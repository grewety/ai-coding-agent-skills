## ADDED Requirements

### Requirement: Portable foreign contribution receipt

The external-upstream receipt SHALL bind the ordered contributed checkpoints, contributor gates and independent reviews, issue identity, canonical PR, strategy, integration range, verified target, integrated gate evidence and complete store identity including archive SHA and approved digest. Offline replay SHALL reconstruct the bindings from retained evidence, independently pinned digests and local Git objects without network access or machine-local paths.

#### Scenario: Replay from different roots
- **WHEN** a verifier relocates both repositories and the portable evidence bundle with their trusted pins and disables network access
- **THEN** replay verifies the exact committed receipt bytes and the original and renewed submissions without querying a remote

#### Scenario: Reject substituted evidence
- **WHEN** a review or gate is missing, a predecessor is dropped, an issue or PR changes, a nested local path appears, or the plan, archive, receipt or evidence bytes differ from their pins
- **THEN** replay fails even if the altered JSON has a recomputed self-digest

#### Scenario: Retain earlier receipts
- **WHEN** a historical operator receipt omits integration mode
- **THEN** replay uses its original schema, issue and ancestry checks
