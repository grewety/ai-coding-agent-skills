# Spec Delta

## MODIFIED Requirements

### Requirement: Prospective review budget defaults
Adopters SHALL declare token/unlimited budgets, finite packets/rounds (default 2 rounds). Keep tighter/earlier limits.
A control assessment SHALL be a distinct, separately signed, independent read-only form that inspects only existing evidence and launches zero execution review packets. Zero packets alone SHALL NOT qualify legacy or ordinary `assess` events. Recovery SHALL retain the full hold until verified settlement, then charge zero packet slots for controls.

#### Scenario: Tighter grant
- WHEN operator lowers limit
- THEN apply at launch/settlement
#### Scenario: Legacy frozen plan
- WHEN USD-frozen
- THEN replay pin without ledger conversion/reset

#### Scenario: Preserve headroom across phases
- **WHEN** eleven ordinary packets and nine distinct verified control assessments settle against twenty packets
- **THEN** nine packet slots remain across the transition to execution, subject to all other limits
- **AND** minutes, tokens and applicable USD still accrue once, with invocation capacity released at settlement

#### Scenario: Reject uncertain or conflicting settlement
- **WHEN** evidence is missing, reused, unverified, bound to another reservation or reports an execution packet for a control assessment
- **THEN** reject settlement and retain the hold without new authority

#### Scenario: Guard recovery custody
- **WHEN** a control request has a tampered Ed25519 signature, reused nonce, stale or revoked grant, conflicting assessor or attempted increase
- **THEN** refuse it without changing balances or granting access

#### Scenario: Limit control authority
- **WHEN** a signed control assessment settles with verified zero execution packets
- **THEN** preserve all other charges, cycle limits and history and grant no execution or budget increase

#### Scenario: Preserve prior charges and the hard cap
- **WHEN** legacy assessments report positive packets or ordinary reviews consume the remaining packet allowance
- **THEN** replay every such charge once and block the next packet at the ceiling even after signed cycle extensions
