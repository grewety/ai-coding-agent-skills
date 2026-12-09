## ADDED Requirements

### Requirement: Serialized repository integration
The Refinery SHALL hold one private claim per repository and require a verified clean rebase with approved companions, exact-head gates, merge evidence and green integrated main CI in order.
#### Scenario: A candidate tries to advance
- WHEN another candidate holds the claim or required evidence is absent or invalid
- THEN refuse advancement or release and retain the outstanding claim.
