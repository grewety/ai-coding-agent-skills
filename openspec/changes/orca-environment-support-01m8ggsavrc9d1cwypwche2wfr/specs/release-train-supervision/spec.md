## ADDED Requirements

### Requirement: Explicit Orca adapter binding
The Supervisor SHALL require explicit adapter selection and verify the Orca executable and runtime identity before a Driver action. Environment variables and visible labels SHALL be discovery hints only.

#### Scenario: Both terminal integrations are present
- **WHEN** Orca and Herdr hints are both present without an explicit selected binding
- **THEN** the Supervisor blocks Driver sends and does not silently select either adapter

#### Scenario: Linux screen reader collision
- **WHEN** executable resolution identifies the system screen reader as the candidate Orca CLI
- **THEN** the adapter refuses it and offers only safe inspection of available evidence

### Requirement: Bound Driver requests and recovery
An Orca Driver action SHALL bind the exact worktree, runtime, native session, phase and request identity to the held authority. Ambiguous or stale observations SHALL be reconciled before another send or launch.

#### Scenario: Submission outcome is ambiguous
- **WHEN** a submission fails or its acceptance is uncertain
- **THEN** the Supervisor treats the original request as potentially active, inspects native evidence and uses supported same-request reconciliation instead of a blind duplicate

#### Scenario: Runtime or terminal handle becomes stale
- **WHEN** the recorded handle is stale or runtime identity changes
- **THEN** the Supervisor rediscovers the handle and verifies the same Driver ownership before any send, stopping on conflict or uncertainty

#### Scenario: Transport acknowledges input
- **WHEN** Orca acknowledges a submission without matching native request and phase evidence
- **THEN** the Supervisor does not claim the intended phase was accepted

### Requirement: Qualified Orca monitoring and human input
The Supervisor SHALL independently qualify monitoring and native human-input surfaces before relying on them for live Driver actions. An idle pane or hook acknowledgment alone SHALL NOT establish either capability.

#### Scenario: Monitoring is unavailable
- **WHEN** a one-shot check cannot return to the same Supervisor with binding, readback and retirement or rearm evidence
- **THEN** live dispatch is blocked and read-only inspection remains available

#### Scenario: Approval surface is unproved
- **WHEN** same-session native approval and denial cannot be demonstrated
- **THEN** the corresponding live interaction is blocked without substituting a pane state or hook result
