## ADDED Requirements

### Requirement: Offline backlog audit

The wiki SHALL report age, lane counts, wave order, dependencies, overlapping scope and possible supersession across Next, Later and Parked without writing. Prerequisites include both `depends_on` and links in dependency or prerequisite sections. Only verified Shipped evidence releases prerequisites.

#### Scenario: Review candidates

- **WHEN** a Later brief has all dependencies shipped and a Next brief has an unresolved prerequisite
- **THEN** the audit identifies the promotion candidate and the blocked brief with its unmet IDs
- **AND** it reports overlapping Next or Later pairs, shared supersession targets and identical paths in recent shipments for human verification

#### Scenario: Checkout unavailable

- **WHEN** the bound product lacks a clean checkout of its verified default branch
- **THEN** the audit reports the unavailable comparison and retains the other findings
- **AND** when available, comparison with the verified default branch reports missing declared paths

### Requirement: Guarded backlog changes

The wiki SHALL restrict drop and reprioritization to unique backlog identities, support SHA-256 preconditions, write-free previews and scoped local commits, and check vault invariants before success. The portable starter SHALL support upgrades from the previous complete inventory.

#### Scenario: Delete on supersede

- **WHEN** an operator drops a brief with an optional verified active or shipped replacement
- **THEN** Git stages only its deletion without producing shipment evidence
- **AND** active Now work, missing or ambiguous identities, open dependents and incoming wikilinks prevent removal with actionable diagnostics

#### Scenario: Revise the queue

- **WHEN** the operator changes priority or prerequisites
- **THEN** the wiki rejects invalid integers, unknown dependencies, self references, cycles and stale digests
- **AND** a valid edit atomically updates the selected fields and UTC date, preserves unrelated bytes and previews the refreshed ranking
