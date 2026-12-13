## ADDED Requirements

### Requirement: Separate store receipts
External receipts SHALL preserve the code and store identities, reviewed head, approved digest, archive SHA and exact gate evidence.

#### Scenario: Reject invalid custody
- **WHEN** the committed receipt differs from retained bytes or names another store
- **THEN** replay fails closed
