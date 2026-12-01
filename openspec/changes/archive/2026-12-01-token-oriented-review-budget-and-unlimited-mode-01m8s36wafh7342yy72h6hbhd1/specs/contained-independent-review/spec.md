## MODIFIED Requirements

### Requirement: Packet-scoped acceptance and finding paths
Review inputs SHALL bind file-specific acceptance to approved packet files. Prompts SHALL require canonical repository-relative citations from the assigned packet. Out-of-packet notes SHALL be retained as warnings without aborting remaining packets; they SHALL NOT substantiate an in-scope finding or zero-waiver acceptance.

#### Scenario: Cross-packet correction context
- **WHEN** a multi-packet run includes file-specific correction criteria
- **THEN** offline admission requires the criteria to be scoped to their actual packet files and retains common outcome criteria across packets.

#### Scenario: Absolute or unrelated finding path
- **WHEN** a reviewer cites an unrelated path or path assigned to another packet
- **THEN** retain a non-fatal warning and continue eligible packets, while the unsupported citation cannot pass acceptance without an evidenced resolution.

#### Scenario: Cross-packet finding remains open
- **WHEN** packet A reports a potential defect in a file assigned to packet B and packet B completes without resolving it
- **THEN** continue packet B, retain the finding and keep the aggregate non-accepting; acknowledgement alone does not close it.
- **AND** closure requires a verified fix and independent review bound to relevant supported evidence, or an independently supported unfounded disposition with evidence and reasoning.

#### Scenario: Unsafe or malformed citation
- **WHEN** a citation uses an absolute path, traversal alias, or malformed receipt identity
- **THEN** do not treat it as an accepted finding or evidence; preserve the applicable integrity and containment failure rules.

### Requirement: Actual review spend settlement
For newly adopted token budgets the durable ledger SHALL track token usage per run and change with a conservative bounded missing-telemetry policy. Unlimited mode SHALL omit token and USD caps while retaining deterministic loop guards. Previously frozen USD-based reviews SHALL retain their pinned accounting and replay rules.

#### Scenario: Budget preflight
- **WHEN** the provable upper bound for a run exceeds either remaining token limit
- **THEN** no packet launches.

#### Scenario: Valid actual cost
- **WHEN** a settled run supplies verified input, output and reasoning-token usage
- **THEN** account for each token once, retain provenance and prevent duplicate settlement.

#### Scenario: Missing or malformed telemetry
- **WHEN** required telemetry is absent
- **THEN** retain its conservative predeclared reservation against the durable change limit across invocations, including after a finite packet circuit breaker stops the run, without claiming measured usage.
- **WHEN** telemetry is malformed or unverified
- **THEN** fail closed and retain the bound until operator disposition.

#### Scenario: Outstanding reservation prevents reuse
- **WHEN** missing telemetry leaves a reservation outstanding and a subsequent run's bound plus that reservation would exceed the change token limit
- **THEN** reject the subsequent launch before provider contact until verified settlement or an explicitly authorized evidenced disposition changes the retained accounting.

#### Scenario: Unlimited subscription review
- **WHEN** a valid unlimited configuration is explicitly selected
- **THEN** impose no token or USD cap, but enforce finite packet or round limits and retain exact review evidence.

#### Scenario: Standalone budget and legacy replay
- **WHEN** an operator explicitly authorizes a standalone review without an OpenSpec parent
- **THEN** bind the selected versioned token or unlimited budget, limits, exact request, host and durable ledger to its admission; reject malformed or unbound configurations.
- **WHEN** replaying an existing standalone USD grant
- **THEN** verify it under its original pinned schema and authority without conversion or reset.

## ADDED Requirements

### Requirement: Review convergence circuit breaker
New budget modes SHALL require a finite packet or round termination guard. The default round guard SHALL stop after two rounds and recommend a cross-family second opinion or an operator Decision Card.

#### Scenario: Non-convergence
- **WHEN** the configured guard is reached with unresolved findings
- **THEN** pause further automatic review and report the remaining findings and next decision options.

#### Scenario: Invalid guard or mode
- **WHEN** a budget mode, token bound or required guard is malformed, missing or unsupported
- **THEN** refuse admission before provider contact.
