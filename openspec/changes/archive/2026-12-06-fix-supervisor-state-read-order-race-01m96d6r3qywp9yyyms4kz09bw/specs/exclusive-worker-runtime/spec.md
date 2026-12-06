## ADDED Requirements

### Requirement: Consistent observation of Linux supervisor records

The Linux supervisor observer SHALL finish each read before starting the next, in reverse causal publication order. It SHALL preserve fail-closed validation of required predecessor records and the original attempt's binding and process identity.

#### Scenario: Valid publication advances during an observation

- **WHEN** the Linux supervisor publishes records in causal order while startup or recovery is being observed
- **THEN** the observer reads settlement, resumption, wait, session, delivery, worker, and supervisor state sequentially in that order
- **AND** publication timing alone cannot cause a visible record to be reported without a required predecessor
- **AND** a record published after its own read can be observed on a subsequent poll.

#### Scenario: Required predecessor is absent

- **WHEN** sealed state includes a worker without its supervisor, a wait without its session, a resumption without its wait, or a settlement without its worker
- **THEN** the observer rejects that state with the applicable integrity diagnostic.

#### Scenario: Published state is invalid or belongs to another attempt

- **WHEN** a published record fails sealed-state validation or its binding, process identity, native session, wait, resolution, or settlement check
- **THEN** the observer rejects the state before it can establish a verified launch, operator wait, or settlement.
