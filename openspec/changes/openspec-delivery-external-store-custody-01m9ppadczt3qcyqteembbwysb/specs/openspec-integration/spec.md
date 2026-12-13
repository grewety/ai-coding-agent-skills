## ADDED Requirements

### Requirement: External store selection
Delivery SHALL accept explicit disjoint canonical Git roots and keep native OpenSpec state out of product changes.

#### Scenario: Reject invalid custody
- **WHEN** the selected store overlaps the product or its ID is malformed
- **THEN** the guard stops before admission
