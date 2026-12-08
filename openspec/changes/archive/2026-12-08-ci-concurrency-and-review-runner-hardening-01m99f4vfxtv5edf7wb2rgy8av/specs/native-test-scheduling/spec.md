## ADDED Requirements

### Requirement: Superseded verification cancellation

The verification workflow SHALL group runs by workflow and Git ref and cancel superseded runs for that group. Pull-request verification and native verification on pushes to main SHALL remain enabled.

#### Scenario: Supersede an active verification run

- **WHEN** another push updates the same pull request or main
- **THEN** the newer run supersedes queued or running verification for that ref
- **AND** verification for distinct refs remains independently scheduled

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the four Windows jobs for the current inventory
- **THEN** the test-file estimates account for the Wave 15 job timings
- **AND** the existing exact-coverage, determinism, time and spread requirements still apply
