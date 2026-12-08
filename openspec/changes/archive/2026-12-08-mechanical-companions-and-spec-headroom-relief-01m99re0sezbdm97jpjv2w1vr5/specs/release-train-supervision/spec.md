## MODIFIED Requirements

### Requirement: Feedback cannot change governance
The Supervisor SHALL retain governance observations for human review, keep hints provisional and advisory, and require full charter, independent review, CI and security gates for promotions. Use the recommended safe, reversible default within the existing grant only with no drift in goal, scope, hard invariants or spend caps. Log a one-line audit note with action, authority and rationale. Governance gates SHALL require Decision Cards. Adopted trains also run Friction Miner.
#### Scenario: Governance observation without an active stop
- WHEN the miner identifies a possible hard-governance improvement but no governance stop has fired
- THEN record a human-required Later observation; otherwise authorized safe waves may proceed without applying it
#### Scenario: Operational hint
- WHEN the miner identifies an operational speedup
- THEN include a provisional handover hint and Later candidate while retaining every gate
#### Scenario: Mandatory end-of-wave retrospective
- WHEN any wave ends, including a manual wave
- THEN the Supervisor SHALL review all seven topics: speed and critical path, preventable roundtrips and rework, token/context/session-rotation efficiency, unexpected behaviors and footguns, headroom and cap pressure, unnecessary human interruptions, and plan overhaul and reprioritization
