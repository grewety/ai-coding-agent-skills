## ADDED Requirements

### Requirement: Serialized repository integration
The Refinery SHALL hold one private claim per repository and require a clean rebase with approved companions, exact-head gates, merge evidence and green main CI for normal release. A claimant or authorized operator can abandon an active claim with a recorded reason.
#### Scenario: A candidate tries to advance
- WHEN another candidate holds the claim or required evidence is absent or invalid
- THEN refuse advancement or normal release and retain the outstanding claim.
