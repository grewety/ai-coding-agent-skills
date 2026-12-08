## MODIFIED Requirements

### Requirement: Read-only exact-head observation

The CLI SHALL validate the repository and PR selector, use only read operations, treat external text as bounded inert display data, and emit compact JSON bound to an open PR's exact head. It SHALL accept optional `--json` with identical output. It SHALL retry a head or merge-state change or inconclusive classification after a brief delay at most once within its deadline. Other errors and a retry without a stable classified result SHALL exit nonzero without a snapshot.

#### Scenario: An observation loses its head binding

- **WHEN** the PR head or merge state changes before the observation is returned
- **THEN** the CLI starts one fresh observation after a brief delay
- **AND** it reports a snapshot only if the new observation classifies and verifies the exact head and merge state

#### Scenario: Classification is temporarily inconclusive

- **WHEN** the available evidence supports no snapshot state
- **THEN** the CLI retries the complete observation once
- **AND** persistent ambiguity exits nonzero without a snapshot state

#### Scenario: A non-transient failure occurs

- **WHEN** the selector is invalid, GitHub evidence is incomplete, or a transport request fails
- **THEN** the CLI exits nonzero without retrying or emitting a snapshot state

#### Scenario: A caller passes the JSON flag

- **WHEN** a caller supplies `--json` with valid selectors
- **THEN** the CLI emits the same compact JSON as it would without the flag
