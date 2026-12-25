## ADDED Requirements

### Requirement: Advisory wiki JSON handoffs
The wiki SHALL derive a one-line `nextHint` from completed operations without extra writes or grants.

#### Scenario: Brief milestones
- WHEN brief-new, brief-move or brief-ship succeeds
- THEN JSON suggests a skill for the resulting lane or wave planning after shipment while plain output remains the ID or status

#### Scenario: Plan inspection
- WHEN wave-plan emits JSON
- THEN its hint distinguishes parallel, single, empty and blocked selections without changing the recommendation
