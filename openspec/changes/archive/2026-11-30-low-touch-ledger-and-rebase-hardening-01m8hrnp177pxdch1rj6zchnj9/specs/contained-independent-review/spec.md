## ADDED Requirements

### Requirement: Actual review spend settlement
The durable review ledger SHALL reserve maximum per-packet spend before launch and settle completed entries to verified reported actual USD cost when available, retaining the reservation when the CLI reports no cost.

#### Scenario: Budget preflight
- **WHEN** the worst-case reservation for all packets would exceed the remaining cap
- **THEN** no packet launches

#### Scenario: Valid actual cost
- **WHEN** a completed run reports valid bounded USD cost
- **THEN** the ledger records and settles the actual cost with durable provenance and prevents duplicate settlement

#### Scenario: Missing or malformed telemetry
- **WHEN** the CLI reports no cost
- **THEN** the ledger retains the full reservation
- **WHEN** cost telemetry is present but malformed or unverifiable
- **THEN** the system stops for operator disposition without releasing the reservation

### Requirement: Bounded automatic review recovery
An adopted low-touch policy SHALL track finite automatic framing and transport retries and deterministic Cycle-1 approach baseline resets separately from the operator review-count cap, subject to original spend, identity, settlement and authority bounds.

#### Scenario: Eligible recovery
- **WHEN** a settled run has a classified invalid receipt, timeout or transport failure, or a Cycle-1 baseline reset clears correction on unchanged validated plan bytes
- **THEN** an eligible retry or reset consumes the automatic sub-allowance and a fresh worst-case reservation before launch without permanently consuming the operator review-count cap

#### Scenario: Exhausted or unsafe recovery
- **WHEN** the sub-allowance or spend is exhausted, identity or validated plan bytes differ, process settlement is unproved, or failure classification is uncertain
- **THEN** automatic recovery stops and no partial review is accepted
