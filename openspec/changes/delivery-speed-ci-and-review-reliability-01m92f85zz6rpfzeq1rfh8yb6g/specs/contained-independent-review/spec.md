## ADDED Requirements

### Requirement: Bounded cumulative review packet allowance

The reviewer SHALL enforce cumulative packet limits on the single change ledger independently of per-export limits, token limits, review counts and round counts. A signed packet extension SHALL bind the exact verified integrated policy revision that governs the frozen plan and ledger, as well as the applicable base caps and integrated ceiling.

#### Scenario: Default settings admit two multi-packet rounds

- **WHEN** the normal integrated delivery path creates a fresh ledger using the shipped prospective packet settings and reserves a one-packet charter and candidate rounds of five and six packets on that ledger
- **THEN** all three reservations succeed without a packet override or extension, with all other caps still enforced

#### Scenario: A valid signed extension raises the allowance on the existing ledger

- **GIVEN** the change has exhausted only its base cumulative packet allowance
- **WHEN** a valid signed extension raises that allowance within the governing integrated ceiling
- **THEN** newly authorized packets can be reserved on the same ledger without resetting its earlier reservations
- **AND** a packet beyond the extended allowance is denied, and replaying the grant adds no capacity

#### Scenario: Signed packet allowance fails closed

- **WHEN** a packet extension is over ceiling, stale, replayed, unsigned, modified, or bound to another plan or ledger
- **THEN** the reviewer rejects the extension and grants no additional packet authority

#### Scenario: Equal numeric caps do not authorize a different policy

- **WHEN** a correctly signed packet extension identifies a different policy revision with identical base caps and integrated ceiling
- **THEN** the reviewer rejects the extension before the ledger allowance changes

### Requirement: Resolved identity for cross-shell admission

The reviewer SHALL bind admission to trusted resolved tools and applicable configuration and runtime roots and preserve offline replay of existing evidence.

#### Scenario: Equivalent launching shells

- **WHEN** preparation and admission shells order PATH differently and resolve the same applicable trusted tools and roots
- **THEN** the ordering difference alone does not block admission

#### Scenario: Effective environment changes

- **WHEN** resolved tooling, configuration, or runtime identity changes
- **THEN** the mismatched prepared admission fails closed

### Requirement: Static-only AgY delta review

The qualified static-only AgY delta-review route SHALL enforce an effective command-tool denial and retain read-only containment and original-process settlement.

#### Scenario: Static reviewer requests command execution

- **WHEN** a qualified static-only AgY reviewer attempts a shell probe or test execution
- **THEN** the tool denies the request and no command starts

#### Scenario: Command denial cannot be verified

- **WHEN** the installed client or effective settings cannot prove the required command denial
- **THEN** the route remains unavailable
