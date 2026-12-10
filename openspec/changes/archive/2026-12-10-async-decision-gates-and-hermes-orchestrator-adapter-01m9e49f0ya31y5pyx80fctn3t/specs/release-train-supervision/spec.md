## ADDED Requirements

### Requirement: Async governance decisions

The Supervisor SHALL keep pending Decision Cards in private atomic state, require an exact active card and allowed code, and block Wave-Train claims while a decision is pending. Optional Hermes supervision SHALL require live qualification and preserve Direct-CLI review.

#### Scenario: An async reply is absent or invalid

- **WHEN** notification fails or a reply is unknown, expired, replayed or mismatched
- **THEN** the bridge grants no approval and keeps any pending card unresolved

#### Scenario: The operator returns a verified reply

- **WHEN** the exact pending card and bound option are verified
- **THEN** the bridge records the selection once and existing phase grants still govern action
