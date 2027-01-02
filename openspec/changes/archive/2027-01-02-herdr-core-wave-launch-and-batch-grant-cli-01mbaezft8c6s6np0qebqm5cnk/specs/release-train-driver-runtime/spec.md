## ADDED Requirements

### Requirement: Publish independent Core decisions and private briefs
The Supervisor SHALL preserve separate record layouts and validate one independently authorized decision per change against the installed descriptor, operator readback and current Driver checkpoint. Terminal bindings SHALL remain separate private evidence.

#### Scenario: Launch pointer
- **WHEN** a slot requires a phase brief
- **THEN** store it privately under `$RECORDS_ROOT/changes/<change_id>/` and deliver only the qualified literal single-line pointer of at most 500 characters

#### Scenario: Mixed checkpoints
- **WHEN** a batch contains a freeze-ready approval and a finish-ready decision
- **THEN** match the former to exact planCommit and planDigest and the latter to the exact candidate. Check change_id, unique decision_id, action, stage, freshness and separate action authority for each
- **AND** reject the whole batch before publication or input on a stale, duplicate, future, mismatched, replayed or shared grant, including a missing required execution or finish grant

#### Scenario: Atomic publication for one or more recipients
- **WHEN** each admitted slot reaches publication
- **THEN** atomically publish and read back its own complete `$RECORDS_ROOT/<change_id>/supervisor-decision.json` before a literal one-line relay of at most 650 characters
- **AND** immediately before every input revalidate action authority, grant freshness, applicable leases and claims, current checkpoint and exact live session binding against independent evidence
- **AND** honor tighter adapter limits, reject controls and overflow without truncation, and require native delivery verification and independent Driver authority checks

#### Scenario: Authority lapses before input
- **WHEN** authority, a grant, lease or claim expires or is revoked after admission or atomic publication
- **THEN** withhold input even for an unchanged terminal, hold the slot and preserve any published decision for reconciliation

#### Scenario: Publication interrupted
- **WHEN** replacement fails or readback differs
- **THEN** send nothing for that slot, expose no partial JSON and retain prior successful decisions without rebroadcast
