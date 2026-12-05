## ADDED Requirements

### Requirement: Verify Windows Herdr runtime before agent launch

The harness SHALL require the operator to explicitly select a supported profile and runtime before launch, then verify the runtime executable, version, attachment and interaction capabilities. The harness SHALL fail closed without substituting Orca, a bare shell or another adapter.

#### Scenario: Profile selection is absent or invalid
- **WHEN** a caller supplies no profile or an unsupported profile
- **THEN** preflight reports the profile error, creates no terminal and sends no input

#### Scenario: An authorized regular run has ambiguous or missing attachment
- **WHEN** a regular run has no verified Core attachment, a selected runtime reports server_not_running, or standalone and Core hints conflict with the selected attachment
- **THEN** the harness reports the failing preflight, creates no terminal and sends no input


### Requirement: Bind regular Windows Herdr agent runs to approved worktrees

The Supervisor package SHALL expose explicit regular and test profiles over a shared native Windows Herdr Core lifecycle. The regular profile SHALL bind each authorized Driver or implementer run to an approved linked Git worktree and its exact owned terminal. The test profile SHALL use the separate isolated run contract.

#### Scenario: An authorized regular agent run is requested
- **WHEN** the operator selects regular, provides a registered approved linked worktree, and holds the applicable role, launch and input authority
- **THEN** the harness verifies canonical cwd and worktree identity, launches a unique background terminal, and retains Core ID, address, creation timestamp, PID and directory device/file identity
- **AND** it preserves the approved records, cache, agent state and linked worktree, uses no-daemon mode for Core Codex, and verifies the retained identity before prompt delivery, bounded observation or cleanup
- **AND** longer instructions use a verified attempt-bound private file handoff outside the native command argument list

#### Scenario: A retained regular terminal or worktree is replaced
- **WHEN** the registered worktree, runtime or terminal identity differs before a prompt or teardown
- **THEN** the harness fails closed and leaves the replacement and unrelated terminals untouched

### Requirement: Isolate native Windows Herdr test-agent runs

The Supervisor package SHALL provide an opt-in PowerShell 7+ test-agent harness with explicit Herdr runtime selection and verified attachment. Every run SHALL own its runtime session, background terminal, scratch checkout, records/cache roots and agent profiles before agent launch.

#### Scenario: An attached Core test run is requested
- **WHEN** an authorized test selects a supported native Windows Herdr Core and client combination
- **THEN** preflight verifies the exact executable, version, named-pipe runtime and test session identity
- **AND** the run uses a private session and configuration, isolated checkout and agent state, and a unique background terminal
- **AND** a Core Codex launch uses no-daemon mode

#### Scenario: The transport or isolation is unverified
- **WHEN** attachment is missing, standalone reports `server_not_running`, the selected transport is ambiguous, or the agent could use a personal profile
- **THEN** the harness reports the failed prerequisite before launching or prompting
- **AND** it preserves existing sessions and performs no implicit adapter substitution

### Requirement: Observe bounded Windows Herdr runs in both profiles

In both regular and test profiles the harness SHALL deliver a bounded literal prompt into the verified owned terminal, observe completion using evidence appropriate to the exact native agent lifecycle, and retain private transcript and lifecycle evidence within explicit deadlines.

#### Scenario: The test uses integrated or plain-terminal observation
- **WHEN** the owned terminal starts a supported integrated, plain-terminal or detached agent
- **THEN** its selected transport preserves literal PowerShell input including dollar signs, USD text and apostrophes for supported prompts up to 650 characters
- **AND** native waits and the outer wait have explicit deadlines
- **AND** the run correlates the transcript and completion evidence to the exact terminal and attempt
- **AND** default known-agent idle fallback alone cannot establish success

#### Scenario: An approved regular agent receives input and goes idle
- **WHEN** a regular Driver or implementer receives a literal prompt containing dollar signs or apostrophes, or an attempt-bound file pointer for longer instructions
- **THEN** the harness preserves the approved input and observes the owned terminal under both a native timeout and an outer deadline
- **AND** it requires attempt-bound handover or exit evidence correlated with terminal readback, and treats idle without completion evidence as incomplete
- **AND** it retains applicable private transcript and lifecycle evidence before owned-terminal teardown


#### Scenario: PowerShell emits diagnostic banners
- **WHEN** diagnostics accompany a structured transport response
- **THEN** response parsing uses the structured output channel
- **AND** the harness retains diagnostic evidence separately

### Requirement: Reconcile and tear down owned Windows Herdr execution assets

For both profiles the harness SHALL verify settlement and tear down only owned terminal resources after success, failure, timeout or partial launch. Both profiles SHALL preserve the live Core service without issuing hc server stop or restart. Regular teardown SHALL preserve the approved worktree and agent state. Test teardown SHALL release isolated scratch or report why it was quarantined.

#### Scenario: A regular run fails or times out
- **WHEN** a regular agent fails or exceeds its deadline after the owned terminal is identified
- **THEN** the harness retains available private transcript, handover and lifecycle evidence, reconciles settlement, kills and removes only that Core terminal, verifies its absence, and retains the worktree and approved state

#### Scenario: An owned Core test attempt times out
- **WHEN** a Core test attempt exceeds its deadline
- **THEN** the harness retains available evidence and reconciles the terminal and child processes
- **AND** it kills and removes the owned terminal idempotently and verifies its absence before releasing scratch state
- **AND** it reports failure and quarantines unresolved scratch if settlement cannot be proved

#### Scenario: Either profile has an uncertain terminal creation
- **WHEN** the harness cannot establish whether a launch took effect
- **THEN** it reconciles the original attempt against the selected runtime inventory before any retry and creates no duplicate or untracked terminal
- **AND** it leaves unrelated terminals and live Core state untouched

### Requirement: Qualify Windows test-agent capabilities from live evidence

The project SHALL distinguish offline fixture checks from bounded native Windows live qualification. It SHALL publish per-agent qualification only for pinned Herdr and agent combinations supported by retained evidence.

#### Scenario: An authorized native Windows qualification run completes
- **WHEN** the Core matrix is assessed for delivery
- **THEN** private evidence covers both profiles and establishes launch, prompt, observation, evidence capture and teardown for at least one integrated agent and one plain-terminal or detached agent at exact versions
- **AND** the matrix marks unproved combinations unqualified and standalone interactive routes unavailable without independent proof
- **AND** the default cross-platform offline test inventory does not launch live agents
