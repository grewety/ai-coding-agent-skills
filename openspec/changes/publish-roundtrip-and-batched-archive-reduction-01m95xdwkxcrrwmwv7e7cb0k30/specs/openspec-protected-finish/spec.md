## ADDED Requirements

### Requirement: Review an implementation candidate before publication

Protected finish SHALL require passing local gates and independent read-only review of the exact implementation SHA before the first push or PR. The Driver SHALL settle locally fixable findings and repeat affected gates and independent review for a changed head before publishing it.

#### Scenario: An unpublished candidate changes

- **WHEN** a finding, target rebase or companion reconciliation changes the candidate SHA before publication
- **THEN** the Driver renews exact-candidate gates, independent review and finish-readiness evidence before publication.

#### Scenario: Cosmetic follow-up after publication

- **WHEN** an edit only changes wording or formatting and contributes no runtime signal or acceptance correction
- **THEN** the Driver holds the edit without another push, preserving the existing candidate and required checks.

#### Scenario: Hosted-only measurement

- **WHEN** local execution cannot provide a required hosted measurement
- **THEN** a separate bounded grant identifies the reason, exact experiment head, permitted triggers, spend and deadline before activation
- **AND** the final implementation head still requires passing gates, independent review and protected checks.

### Requirement: Verify one protected closure for an authorized wave

An adopting project SHALL require separate batch authority after all authorized wave implementation PRs merge. The batch SHALL preserve each member's exact implementation and integrated gate evidence, receipt, spec promotion, archive and issue acceptance. The closure SHALL contain only verified OpenSpec records and committed delta promotions.

#### Scenario: Wave members qualify for one closure

- **WHEN** every wave member has verified protected integration and passing gates at the named shared base
- **THEN** one closure reconciles the authorized committed deltas, verifies already-correct current specs, stamps identity on newly created specs, moves each complete native change unchanged to its dated archive, and includes each member's independently pinned factual receipt.
- **AND** the Driver verifies the exact closure history and diff, runs strict spec and metadata validation and full local closure gates, and obtains fresh independent factual review of the exact closure SHA covering every member before publication.
- **AND** the protected closure PR uses `Closes #<issue>` for each verified issue and requires exact-head `verify`, applicable Aikido and review checks, and default-branch merge readback.
- **AND** closure acceptance requires per-member readback of matching specs, receipt, archive and issue closure after protected merge.

#### Scenario: Batch proof or protection is incomplete

- **WHEN** authority, member identity, merge and integrated-gate evidence, a receipt, archive move, expected promotion, exact closure evidence or protection is missing, mismatched or uncertain
- **THEN** finish stops at the affected boundary, retains the known evidence and reconciles the existing batch before retrying.
- **AND** legacy single-change proof and receipt replay retain their original scope, and the deterministic single-change proof cannot substitute for factual wave review.

## MODIFIED Requirements

### Requirement: Finish readiness for current specs

Before finish readiness, the orchestrator SHALL verify promotion of the candidate's native delta requirements into current specs with valid identity metadata. Under explicit integrated adoption and authorized wave membership, readiness SHALL validate the exact proposed promotion in isolation from the candidate's committed deltas and retain its evidence for later reconciliation on the shared integrated closure base.

#### Scenario: Missing or mismatched promotion

- **WHEN** a required promotion in the implementation candidate or the authorized wave preview is missing, semantically mismatched or has invalid identity metadata
- **THEN** readiness reports the exact deficiency and blocks terminal delivery until the candidate or proposed promotion is corrected and reverified.
- **AND** the single-change closure preserves product and current-spec content.

#### Scenario: Reconcile a verified wave preview

- **WHEN** the final shared integration base is available for an authorized wave
- **THEN** verify the final exact promotion against the base and committed member deltas, preserve unrelated requirements and require fresh closure gates and review before publishing.
