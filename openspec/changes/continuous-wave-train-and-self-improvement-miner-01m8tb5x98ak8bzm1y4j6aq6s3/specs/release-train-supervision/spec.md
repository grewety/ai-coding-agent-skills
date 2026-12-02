## ADDED Requirements

### Requirement: Bounded revocable Wave-Train grant
An adopting project SHALL require an explicit valid Wave-Train grant binding max_waves, max_wall_hours, a kill-switch pause file and auto_promote_loop_improvements before automatic continuation. It SHALL track consumed waves and expiry and revalidate the grant and all applicable phase authority before each launch.

#### Scenario: Continuation denied
- **WHEN** the grant is absent, invalid, expired or exhausted, the pause file exists, or goal, scope or invariant drift, CI failure or a security finding fires a governance stop
- **THEN** the Supervisor writes the wave recap and halts without launching a successor

### Requirement: Exclusive wave claim
Before dispatch the train SHALL atomically acquire an exclusive durable claim on a remaining wave and permit at most one successor per claim. An uncertain launch SHALL be reconciled before further dispatch.

#### Scenario: Competing final-wave attempts
- **WHEN** two continuation attempts race for the final remaining wave
- **THEN** only one obtains its durable claim and only that claimant may dispatch one successor

#### Scenario: Lost adapter acknowledgement
- **WHEN** an adapter acknowledgement is lost after a dispatch attempt
- **THEN** the claim remains unresolved and no further dispatch occurs until the actual launch is reconciled

### Requirement: Fresh Supervisor rotation
The train SHALL start each subsequent wave in a fresh Supervisor conversation with only a compact structured verified handover, after independent adapter qualification and live state reconciliation. It SHALL support documented Herdr, Orca and Antigravity conversation routes without assuming host equivalence.

#### Scenario: Adapter rotation
- **WHEN** an authorized successor is launched through Herdr, Orca or Antigravity
- **THEN** a fresh session receives the verified handover and the prior Supervisor conversation is not reused

#### Scenario: Adapter unavailable
- **WHEN** adapter qualification or handover verification is missing
- **THEN** no successor is launched and the stop is recorded

### Requirement: Feedback cannot change governance
The train SHALL treat operational hints as provisional non-authoritative guidance, retain governance observations for human review, and require full charter, independent review, CI and security gates for any promoted improvement.

#### Scenario: Governance observation without an active stop
- **WHEN** the miner identifies a possible hard-governance improvement but no governance stop has fired
- **THEN** it records an observation with a human-required gate in the later lane and may continue an otherwise authorized safe wave without applying that change

#### Scenario: Operational hint
- **WHEN** the miner identifies an operational speedup
- **THEN** it includes a provisional hint in the handover and a later brief candidate, without weakening any gate

### Requirement: Controlled improvement promotion
The train SHALL use auto_promote_loop_improvements to control promotion of eligible operational candidates from the later lane. Promotion never weakens hard governance and retains all required charter, independent review, CI and security gates.

#### Scenario: Automatic promotion disabled
- **WHEN** auto_promote_loop_improvements is false and an eligible operational candidate is mined
- **THEN** it remains in the later lane for manual promotion

#### Scenario: Automatic promotion enabled
- **WHEN** auto_promote_loop_improvements is true and an eligible operational candidate is mined
- **THEN** automatic promotion is permitted only within the stated governance gates, without weakening hard governance
