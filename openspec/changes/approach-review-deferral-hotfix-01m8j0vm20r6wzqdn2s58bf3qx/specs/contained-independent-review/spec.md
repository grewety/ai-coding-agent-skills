## ADDED Requirements

### Requirement: Approach replay distinguishes declared deferrals from coverage gaps

Offline approach review replay SHALL preserve charter-v1 readiness for admitted declared deferrals and containment boundaries while blocking real coverage gaps and open in-scope ledger items.

#### Scenario: Valid declared limitations
- **WHEN** a complete zero-finding approach review has only valid charter-bound declared-deferral and containment-boundary limitations, no open in-scope ledger items, and satisfies the selected whole-file or receipt-only proof policy
- **THEN** replay preserves the admitted freeze-ready action and retains the limitations in the evidence.

#### Scenario: Real gap or unresolved in-scope item
- **WHEN** an approach receipt contains a packet-gap or another real coverage gap, or an in-scope ledger item remains open
- **THEN** replay cannot return freeze-ready.

#### Scenario: Candidate review remains strict
- **WHEN** a candidate review has any coverage limitation or fails its bound identity, receipt framing or selected proof requirements
- **THEN** the candidate cannot satisfy the existing zero-waiver acceptance gate.
