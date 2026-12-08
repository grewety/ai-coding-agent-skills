## ADDED Requirements

### Requirement: OpenSpec delivery package headroom
The OpenSpec delivery package SHALL ship at most 49 files. The delivery CLI, protected finish, and finish readiness scripts SHALL each be smaller than 48,000 bytes, and package scripts SHALL remain below the 49,500-byte warning threshold.

#### Scenario: Verify the refactored distribution
- WHEN the local candidate and the affected delivery suites are verified
- THEN the size and inventory checks pass with no delivery script byte warnings
- AND existing entrypoints, exit codes, output schemas, and fail-closed checks retain their behavior
