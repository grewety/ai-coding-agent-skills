## ADDED Requirements

### Requirement: Token-accounted brief continuation

A brief continuation SHALL select token accounting from the verified integrated parent and validate token spend and retained holds against the sealed brief and ledger. Existing USD plans SHALL retain their original validation.

#### Scenario: A valid token-accounted brief continues

- **WHEN** the frozen Goal Contract, planning review, budget evidence and ledger match the sealed token-mode brief
- **THEN** continuation can emit matching bounded local authority without granting finish authority

#### Scenario: Token evidence is missing or inconsistent

- **WHEN** a token-mode brief has missing or mismatched spend evidence or exceeds its verified ceiling
- **THEN** continuation stops without falling back to USD validation
