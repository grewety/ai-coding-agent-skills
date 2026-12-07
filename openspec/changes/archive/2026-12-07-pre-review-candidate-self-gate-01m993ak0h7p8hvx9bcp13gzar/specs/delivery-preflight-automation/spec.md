## ADDED Requirements

### Requirement: Read-only local candidate self-gate

The repository SHALL provide a read-only local gate before paid candidate review or pull request creation. The gate SHALL check package limits, shared scripts, script references, version pins, export host paths, OpenSpec, and the distribution build. With a trusted Hermes source configured, it SHALL require zero added findings against the selected Git base.

#### Scenario: Check a valid candidate

- **WHEN** a Driver runs the gate against a valid local candidate
- **THEN** the command exits successfully, reports check statuses and elapsed time, and removes its scratch build output without modifying the working tree or index

#### Scenario: Report mechanical regressions and approaching limits

- **WHEN** a candidate exceeds a package cap, has a divergent shared script, references a missing packaged script, has a stale version pin, leaks a host path, or fails validation, build, or configured scanner parity
- **THEN** the command exits unsuccessfully and identifies the failing check
- **AND** approaching a size cap produces a warning while the candidate remains within the limit

#### Scenario: Run without a trusted Hermes scanner

- **WHEN** the gate runs without a configured trusted Hermes source
- **THEN** it reports the parity check as skipped and evaluates the remaining checks
