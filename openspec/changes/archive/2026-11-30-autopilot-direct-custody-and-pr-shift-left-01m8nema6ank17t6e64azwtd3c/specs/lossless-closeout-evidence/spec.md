## ADDED Requirements

### Requirement: Direct-edit closeout custody is sealable and replayable
The system SHALL provide deterministic sealing and independent replay of schema 2 direct-edit authority, custody, closure and receipt from retained evidence, without requiring exclusive worker checkpoints or bootstrap waivers.

#### Scenario: Verified direct-edit closeout
- **WHEN** retained authority, a detached stream-verified Direct-CLI review with `deliveryAccepted: false` and `zeroWaiver: true`, exact-SHA gates and verified PR merge and integrated-main readbacks establish the complete custody chain
- **THEN** finish readiness and receipt replay accept the schema 2 chain while preserving its exact identities and evidence hashes

#### Scenario: Missing or mismatched custody
- **WHEN** any required candidate, gate, review, merge, integrated revision or evidence binding is absent, altered, unverified or inconsistent
- **THEN** sealing or replay fails closed and does not substitute a bootstrap disposition

#### Scenario: Task completion and reviewed PR fix
- **WHEN** a reviewed parent has a verified checkbox-only acceptance child and, if present, independently reviewed PR-fix delta commits before merge
- **THEN** custody replay verifies each applicable edge and its gates and review provenance through the merged head

#### Scenario: Invalid lineage
- **WHEN** an acceptance child changes more than authorized task checkboxes or a PR fix lacks valid exact-head lineage or review
- **THEN** closeout is rejected

### Requirement: Self-hosted candidate tooling is verified outside the worktree
When the candidate changes delivery or reviewer tooling, the operator workflow SHALL use a verified clean detached candidate snapshot for those scripts and preserve the separate reviewer workspace.

#### Scenario: Candidate changes its own tooling
- **WHEN** self-hosted candidate scripts are needed before merge
- **THEN** the workflow verifies and runs the exact candidate snapshot outside the working checkout and defers installed-profile updates until separately authorized after merge
