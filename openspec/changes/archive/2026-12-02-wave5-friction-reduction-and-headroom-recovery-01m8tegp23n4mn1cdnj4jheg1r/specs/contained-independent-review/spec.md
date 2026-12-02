## ADDED Requirements

### Requirement: Offline review admission authoring
The review CLI SHALL provide one offline admission command that binds the retained expectation, host configuration and ledger using the existing runtime and ledger identity calculations, creates a private admission and immediately performs the ordinary offline verification.

#### Scenario: Valid token admission
- **WHEN** valid schema-2 token limits include positive overhead and all retained inputs match
- **THEN** the command writes `admission.json` with mode 0600 and reports the result of the same offline check used for separately authored admissions

#### Scenario: Invalid or mismatched inputs
- **WHEN** a budget, runtime, ledger identity or custody condition is invalid or mismatched
- **THEN** the command fails closed without authorizing or launching a review
