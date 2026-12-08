## MODIFIED Requirements

### Requirement: Feedback cannot change governance
Operational hints SHALL stay provisional and advisory. Governance requires human review; promotions retain full charter, independent review, CI and security gates. Use zero-confirmation within grants. Run all seven retrospective questions after every wave and Friction Miner for adopted trains.

#### Scenario: Governance observation without an active stop
- WHEN the miner identifies a possible hard-governance improvement but no governance stop has fired
- THEN record a human-required Later observation; otherwise authorized safe waves may proceed without applying it

#### Scenario: Operational hint
- WHEN the miner identifies an operational speedup
- THEN include provisional handover hint and Later candidate; retain every gate
