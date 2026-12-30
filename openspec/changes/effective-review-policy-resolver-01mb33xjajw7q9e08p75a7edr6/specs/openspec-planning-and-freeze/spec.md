## ADDED Requirements

### Requirement: Inspect effective review policy by phase

Delivery SHALL derive phase policy only from the verified integrated parent. Matching human and deterministic JSON views SHALL identify the full parent SHA, contract file, marker, available verified host pin, accounting mode and applicable review, round, packet, duration, token and USD ceilings. Inspection SHALL grant no authority and leave repository, configuration and records unchanged.

#### Scenario: Planning against an integrated token policy

- **WHEN** a draft has a verified integrated parent with 12 reviews, 4 rounds, 20 packets and token ceilings of 1000000 per invocation, 10000000 per run and 20000000 per change
- **THEN** repeated planning queries with identical inputs return identical JSON with those limits, mode `tokens`, the exact parent and its root `openspec-low-touch` source
- **AND** a worktree edit raising those limits has no effect

#### Scenario: Execution and finish preserve historical accounting

- **WHEN** a frozen plan's verified parent uses legacy USD and the target has since adopted tokens
- **THEN** execution and finish each report their own phase and the original `usd` ceilings and parent, subject to the existing phase restrictions
- **AND** a phase outside the allowlist cannot yield a usable allowance

#### Scenario: Unverified policy is rejected

- **WHEN** the parent is unmerged, the binding is ambiguous, or the only policy marker exists in the working tree
- **THEN** the command fails with a diagnostic and no effective policy derived from those sources

#### Scenario: Command usage is safe

- **WHEN** an operator requests help for `delivery-cli.mjs policy-context --change <id> --phase <planning|execution|finish> [--json]` or supplies a missing change or invalid phase
- **THEN** help shows the supported forms without requiring records and invalid invocations exit unsuccessfully without side effects

### Requirement: Report only supported remaining allowances

Delivery SHALL account for applicable tighter bounds, verified consumption and outstanding reservations in supplied or discovered active records for the selected change. It SHALL distinguish unavailable values from zero and SHALL never infer fresh capacity from absent, conflicting or invalid evidence.

#### Scenario: A bounded active run has outstanding usage

- **WHEN** a verified 180 minute limit has 45 minutes of recorded use and a 10000000 token run has 3000000 settled and 1000000 separately held tokens with no tighter bounds
- **THEN** the result reports 135 minutes and 6000000 run tokens remaining alongside supported review, round and packet balances and the verified host pin
- **AND** the hold and all input files remain unchanged

#### Scenario: Legacy spend exhausts the ceiling

- **WHEN** USD charges and retained reservations together reach the applicable historical ceiling
- **THEN** the remaining USD allowance is zero without conversion to tokens or creation of a new ledger

#### Scenario: Evidence is absent or conflicting

- **WHEN** no active spend or duration evidence exists
- **THEN** verified policy ceilings remain visible and unknown balances and duration are explicitly unavailable
- **AND** supplying conflicting change identities or host pins instead fails closed without disclosing configuration contents
