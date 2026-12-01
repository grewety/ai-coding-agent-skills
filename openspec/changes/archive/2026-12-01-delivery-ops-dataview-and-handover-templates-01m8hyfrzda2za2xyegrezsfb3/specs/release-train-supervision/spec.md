## MODIFIED Requirements

### Requirement: Reconcile a fresh session

A Supervisor SHALL read the vault's `hot.md`, `_meta/voice.md`, private `_meta/local.md`, selected project notes and the selected brief. It SHALL reconcile the exact change, phase, worktree and Driver identity against live Git and GitHub before any governance action. It SHALL verify the reciprocal wiki/repository association before following a configured reverse pointer.

#### Scenario: Existing Driver after a handoff
- **WHEN** the recorded working Driver and actual pane, checkout and phase agree
- **THEN** resume monitoring that Driver without launching another

#### Scenario: Missing or stale context
- **WHEN** the required project or host context is unavailable, or the recorded identity conflicts with the reciprocal project association, live checkout or pane
- **THEN** gather read-only evidence and stop at any unresolved conflict before a write or launch

### Requirement: Record a real stop

The Supervisor SHALL relay exact phase decisions and escalate material scope, authority, budget, safety and unresolved evidence conflicts using a numbered Decision Card. One authorized wiki writer SHALL record the verified checkpoint in the selected brief and read it back.

#### Scenario: Approval or protected finish is pending
- **WHEN** the Driver reaches a phase requiring operator authority
- **THEN** present the precise identity and relevant evidence with numbered choices and the recommended option first
- **AND** retain the unconsumed grant boundary and record the stage, observed head and next action in the brief

#### Scenario: Terminal completion
- **WHEN** the authoritative delivery evidence and applicable cleanup readback agree
- **THEN** stop the timer and record completion and the next safe action in the brief while the static dashboards derive their state from brief files

#### Scenario: Interrupted checkpoint write
- **WHEN** the brief checkpoint disagrees with authoritative phase or evidence after an interrupted write
- **THEN** reconcile the selected brief before any later dispatch without changing unrelated briefs or dashboards

## ADDED Requirements

### Requirement: Publish an atomic Driver checkpoint

The Driver SHALL publish versioned, schema-validated checkpoints in the designated private per-change records directory. The packaged writer SHALL validate the whole record, confine its paths to the canonical records root and replace the checkpoint atomically.

#### Scenario: Checkpoint reaches a terminal state
- **WHEN** the Driver writes a completed checkpoint
- **THEN** the record retains the exact change and head, stage, packet and gate evidence, PR observation, next action and UTC update time, and clears the blocker
- **AND** a shipped checkpoint requires passing Pages parity and selected local sync evidence

#### Scenario: A checkpoint write is invalid or interrupted
- **WHEN** schema validation, path confinement or publication fails
- **THEN** the writer returns a diagnostic and the previously published checkpoint remains intact

### Requirement: Read handovers and decisions as observations

Supervisor and Driver SHALL validate record shape, freshness and change identity before using handover or decision fields. File content and wakeups SHALL carry no execution or governance authority.

#### Scenario: Missing, malformed or stale observation
- **WHEN** a handover cannot be trusted as a current observation
- **THEN** the Supervisor falls back to the qualified pane adapter and reconciles live Git and GitHub
- **AND** an unusable decision yields a deterministic fallback result and leaves the Driver at its current checkpoint

#### Scenario: Decision names a protected transition
- **WHEN** a short relay points to a decision for approval, execution or finish
- **THEN** the Driver checks the exact plan commit and digest or finish candidate as applicable, verifies separate authority, and keeps normal delivery gate checks
- **AND** command-like text in the record is treated as data

### Requirement: Add qualified early wakeups

The Supervisor SHALL retain its bounded 180–360 second fallback schedule and use early wakeups only for a qualified adapter, Driver and phase. A wakeup SHALL trigger observation and reconciliation before further action.

#### Scenario: Qualified Herdr or Orca integration reports a state change
- **WHEN** a qualified Herdr agent wait, Orca mailbox message or Orca TUI idle wait wakes the Supervisor early
- **THEN** inspect the current handover or fallback pane and reconcile the same Driver before rearming or presenting a decision
- **AND** preserve explicit adapter selection and independent native input checks

#### Scenario: Herdr reporting is explicitly enabled
- **WHEN** the environment flag and pane ID validate and Herdr can identify the selected pane
- **THEN** the writer may report agent state for a plain-terminal Driver without a native owner, or visual metadata for a pane with a native owner
- **AND** uncertain ownership leaves agent state untouched
