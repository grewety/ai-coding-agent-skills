## MODIFIED Requirements

### Requirement: Explicit Orca adapter binding

The Supervisor SHALL require explicit adapter selection and verify the Orca executable and runtime identity before a Driver action. Environment variables and visible labels SHALL be discovery hints only. Executable validation and discovery SHALL follow the selected platform's path rules, including native Windows case-insensitive `Path` lookup and `PATHEXT`.

#### Scenario: Both terminal integrations are present

- **WHEN** Orca and Herdr hints are both present without an explicit selected binding
- **THEN** the Supervisor blocks Driver sends and does not silently select either adapter

#### Scenario: Linux screen reader collision

- **WHEN** executable resolution identifies the system screen reader as the candidate Orca CLI
- **THEN** the adapter refuses it and offers only safe inspection of available evidence

#### Scenario: Native Windows executable resolution

- **WHEN** Orca is installed on native Windows and selected through a valid executable on `Path` or a literal absolute executable override containing spaces
- **THEN** the adapter resolves the executable under Windows path semantics and rejects overrides with shell arguments, metacharacters, control characters or missing executable files

### Requirement: Bound Driver requests and recovery

An Orca Driver action SHALL bind the exact worktree, runtime, native session, phase and request identity to the held authority. Ambiguous or stale observations SHALL be reconciled before another send or launch. The journal and authority SHALL bind the SHA-256 of the original literal request bytes.

#### Scenario: Submission outcome is ambiguous

- **WHEN** a submission fails or its acceptance is uncertain
- **THEN** the Supervisor treats the original request as potentially active, inspects native evidence and uses supported same-request reconciliation instead of a blind duplicate
- **AND** a supported send retry uses `--retry-request` with the original verified request ID and literal request bytes

#### Scenario: Runtime or terminal handle becomes stale

- **WHEN** the recorded handle is stale or runtime identity changes
- **THEN** the Supervisor rediscovers the handle and verifies the same Driver ownership before any send, stopping on conflict or uncertainty

#### Scenario: Transport acknowledges input

- **WHEN** an Orca 1.4.251 terminal-send envelope reports acceptance and consistent original request identity
- **THEN** the adapter classifies the transport outcome from the nested send and mutation evidence, preserving provider, warnings and the distinction between `input_accepted` and `turn_started`
- **AND** without matching native request and phase evidence the Supervisor does not claim that the intended phase was accepted

#### Scenario: Terminal launch or recovery

- **WHEN** the Supervisor is admitted to launch a terminal-bound Driver or reconcile an ambiguous terminal launch
- **THEN** the adapter selects `--surface terminal` explicitly
- **AND** a fresh launch requires verified Driver absence, while any retry uses the original verified launch operation ID via `--retry-launch` after reconciliation and preserves the bound agent and request

### Requirement: Qualified Orca monitoring and human input

The Supervisor SHALL independently qualify monitoring and native human-input surfaces before relying on them for live Driver actions. An idle pane or hook acknowledgment alone SHALL NOT establish either capability.

#### Scenario: Monitoring is unavailable

- **WHEN** a one-shot check cannot return to the same Supervisor with binding, readback and retirement or rearm evidence
- **THEN** live dispatch is blocked and read-only inspection remains available

#### Scenario: Approval surface is unproved

- **WHEN** same-session native approval and denial cannot be demonstrated
- **THEN** the corresponding live interaction is blocked without substituting a pane state or hook result

#### Scenario: Terminal wait capability differs

- **WHEN** the Supervisor selects a bounded terminal wait
- **THEN** it uses `tui-idle` only for a supported current TUI agent with verified non-null `agentWait` evidence and otherwise uses an applicable verified exit wait or the existing timeout fallback
- **AND** a wait observation grants no native phase acceptance or governance authority

## ADDED Requirements

### Requirement: Qualify native Windows Orca terminal integration

The Supervisor SHALL retain privately the bounded live qualification for the exact Orca version, host platform and native client before claiming supported native Windows terminal capabilities.

#### Scenario: Disposable Windows pilot produces evidence

- **WHEN** an authorized pilot runs with native Windows and Orca 1.4.251
- **THEN** it uses a fresh disposable terminal and records the observed outcome for discovery, terminal launch, send and retry observation (`input_accepted` vs `turn_started`), bounded wait and screen read, same-session native approval/denial attempt, monitor wake/readback/rearm attempt, stale-handle ownership rediscovery and clean close
- **AND** it leaves active Driver sessions untouched and retains only verified capability claims, with read-only inspection for unproved capabilities
