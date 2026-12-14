## ADDED Requirements

### Requirement: Manual title evidence

For manual snapshots the envelope SHALL require exactly the body and, if and only if `title_sha256` exists, the title. Each source MUST match its own SHA-256 pin before analysis.

#### Scenario: Pinned title

- **WHEN** both sources match
- **THEN** analysis may cite both or just the body using the corresponding digests
- **AND** missing or wrong title digests and repeated title IDs invalidate the result

#### Scenario: No title pin

- **WHEN** only the body is pinned
- **THEN** body-only analysis remains valid and any title source or citation is rejected
