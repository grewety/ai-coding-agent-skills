## ADDED Requirements

### Requirement: Reject reservations while a finish trigger outcome is pending

A finish-credit decision SHALL refuse a new reservation when the reopened journal contains a pending reservation.

#### Scenario: Late reader observes a winning reservation

- **WHEN** a reader opens the journal after another writer has published a reservation and before its outcome is settled
- **THEN** the reader observes the pending reservation and returns `FINISH_TRIGGER_OUTCOME_PENDING`
- **AND** the journal still contains exactly the original reservation
