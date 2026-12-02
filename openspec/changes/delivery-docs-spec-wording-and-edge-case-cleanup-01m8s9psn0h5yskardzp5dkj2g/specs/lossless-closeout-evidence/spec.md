## MODIFIED Requirements

### Requirement: Factual closure review and successor evidence
Closure SHALL require factual review unless policy admits verified schema-2 deterministic proof. Every factual closure review, including elective review, SHALL be fresh and independent at the exact closure SHA after gates and before publication. Its session, packet and JSON SHALL each be distinct from those of implementation review. The closure record SHALL identify the proof used and retain review identity and correction history across successors.

#### Scenario: Record-only closure review
- **WHEN** a closure contains only the approved archive relocation and its verified receipt and permitted evidence
- **THEN** the Driver records the applicable deterministic proof or fresh independent factual review at that SHA

#### Scenario: Archive-only closure without deterministic proof
- **WHEN** the closure is archive-only and deterministic provenance is unavailable, including when a waiver prevents zero-waiver proof
- **THEN** the Driver obtains fresh independent factual review at the exact closure SHA after closure gates and before publication
- **AND** the review verifies receipt facts, evidence lineage, gates and the complete archive change

#### Scenario: Elective factual review reuses implementation review evidence
- **WHEN** deterministic proof is available and an elective factual closure review reuses the implementation review session, packet or JSON
- **THEN** the delivery procedure rejects the submitted factual review

#### Scenario: Closure correction successor
- **WHEN** a closure finding requires a correction
- **THEN** the prior review and its disposition remain retained
- **AND** the successor receives applicable real gates and independent review at its exact SHA
- **AND** the correction does not reset the existing correction budget

### Requirement: Deterministic record-only closure evidence
The system SHALL admit zero-cost closure proof only when complete tree comparison, byte-identical relocated planning inputs, receipt lineage and exact closure gates verify an archive-only change and the required zero-waiver review evidence is present.

#### Scenario: Verified relocation
- **WHEN** a schema-2 closure contains only the approved dated archive relocation and verified receipt with permitted evidence, and exact closure gates and zero-waiver review provenance verify
- **THEN** deterministic verification may satisfy the closure review gate under the adopting policy

#### Scenario: Other changes
- **WHEN** a closure candidate includes a non-archive change
- **THEN** the record-only route is refused and the change follows ordinary independent code review

## ADDED Requirements

### Requirement: Operator-waived closure receipt custody
The guard SHALL recognize `operator-waived-closure-receipt` as a distinct receipt kind with a verified operator decision, exact implementation and integration provenance, applicable gates and mandatory inline `deferredItems` provenance. Each item SHALL identify the originating review or thread, original severity, affected path and location, disposition and rationale, and the accountable follow-up for deferred work.

#### Scenario: Authorized waived receipt
- **WHEN** retained authority and evidence match the change, exact head, waived obligation and recorded deferred items
- **THEN** the receipt verifies with the waiver visible and all unwaived review, gate and archive checks enforced

#### Scenario: Incomplete or mismatched provenance
- **WHEN** the deferred-item inventory is missing, empty, ambiguous or mismatched, or the waiver is stale or scoped to another change
- **THEN** the guard refuses the receipt
- **AND** waived evidence cannot satisfy deterministic zero-waiver proof

#### Scenario: Earlier receipt replay
- **WHEN** an earlier receipt is replayed under its original policy and schema
- **THEN** replay retains its existing interpretation and archived bytes
