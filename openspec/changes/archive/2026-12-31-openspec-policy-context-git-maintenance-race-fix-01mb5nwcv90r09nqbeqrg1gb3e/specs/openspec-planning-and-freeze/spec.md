## MODIFIED Requirements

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

#### Scenario: Fixture isolation prevents detached git maintenance races

- **WHEN** a disposable `policy-context` test fixture successfully completes `git init`
- **THEN** it immediately calls `configureFixtureGit(repo)` before any commit to set and verify local `maintenance.auto=false` and `gc.auto=0` without modifying enclosing checkouts
- **AND** full `snapshot(root)` equality before and after each query detects changes to working-tree files, the index, `HEAD`, refs and delivery configuration or records
