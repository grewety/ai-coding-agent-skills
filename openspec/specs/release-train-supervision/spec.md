---
metadata_version: 1
artifact: spec
capability: release-train-supervision
---
# release-train-supervision Specification

## Purpose

Make authorized Driver dispatch and reactive monitoring recoverable across Supervisor sessions using verified worktree state and a portable wiki handoff.

## Requirements

### Requirement: Reconcile a fresh session

A Supervisor SHALL read the vault's `hot.md`, `_meta/voice.md`, private `_meta/local.md`, selected project notes and the selected brief. It SHALL reconcile the exact change, phase, worktree and Driver identity against live Git and GitHub before any governance action. It SHALL verify the reciprocal wiki/repository association before following a configured reverse pointer.

#### Scenario: Existing Driver after a handoff
- **WHEN** the recorded working Driver and actual pane, checkout and phase agree
- **THEN** resume monitoring that Driver without launching another

#### Scenario: Missing or stale context
- **WHEN** the required project or host context is unavailable, or the recorded identity conflicts with the reciprocal project association, live checkout or pane
- **THEN** gather read-only evidence and stop at any unresolved conflict before a write or launch

### Requirement: Verify an authorized Driver launch
The Supervisor SHALL verify phase authority and root the Driver in the verified worktree for that phase. It SHALL use only configured authentication, check launch delivery on the selected pane, and reconcile uncertain launches before retry.

#### Scenario: Worktree dispatch
- **WHEN** a phase grant and dedicated worktree are verified
- **THEN** launch or relay into the intended Driver, initialize SSH agent access only where required by the approved local setup, and observe the expected cwd, session and request
- **AND** keep host configuration and authentication material outside tracked wiki files

#### Scenario: Adapter cannot prove delivery
- **WHEN** the host cannot confirm correct launch, request delivery or capable monitoring
- **THEN** do not assume the Driver started or send a duplicate request
- **AND** retain verified observations for recovery

### Requirement: Maintain reactive monitoring
The Supervisor SHALL arm a one-shot schedule in the same turn as an authorized launch or unblock, inspect the identified Driver and relevant repository evidence at each wake, and rearm while work is active. It SHALL keep ownership through verified completion or a genuine governance stop.

#### Scenario: Routine progress
- **WHEN** the scheduled check finds work or a routine recoverable failure within the granted phase
- **THEN** handle the diagnostics internally, report concise observed progress and schedule the next check before yielding

#### Scenario: Monitoring fails after launch
- **WHEN** the active Driver cannot be attached to the intended timer
- **THEN** switch to a verified in-session monitoring route when available
- **AND** preserve the active session and escalate the unresolved monitoring failure if no verified route remains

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

### Requirement: Supervisor guidance for verifier findings and PR fixes

The Supervisor reference SHALL explain how to triage findings against the local verifier trust model and plan targeted PR-fix delta review within existing authority.

#### Scenario: Triage a local verifier finding
- **WHEN** a finding concerns a local CLI verifier
- **THEN** the Local-CLI Trust-Boundary Filter distinguishes actual verifier logic, integrity and evidence-custody defects from objections that assume a remote trust service outside the declared model
- **AND** the reference directs the Supervisor to preserve evidence, repair genuine defects with regression coverage, route any required disposition through existing authority, and avoid treating a trust-model objection as blanket clearance for a real finding

#### Scenario: Allow bounded packet spillover
- **WHEN** a targeted PR-fix delta review may spill into a second packet
- **THEN** the reference explains how to request up to two packets in the original scoped grant, within the applicable cap and the existing review and finish admission rules
- **AND** it preserves exact scope, spend reservation and proof requirements, including separate authority for retries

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

### Requirement: Qualify native Windows Orca terminal integration

The Supervisor SHALL retain privately the bounded live qualification for the exact Orca version, host platform and native client before claiming supported native Windows terminal capabilities.

#### Scenario: Disposable Windows pilot produces evidence

- **WHEN** an authorized pilot runs with native Windows and Orca 1.4.251
- **THEN** it uses a fresh disposable terminal and records the observed outcome for discovery, terminal launch, send and retry observation (`input_accepted` vs `turn_started`), bounded wait and screen read, same-session native approval/denial attempt, monitor wake/readback/rearm attempt, stale-handle ownership rediscovery and clean close
- **AND** it leaves active Driver sessions untouched and retains only verified capability claims, with read-only inspection for unproved capabilities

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

### Requirement: Consistent release train roles
Release-train guidance SHALL distinguish the human Operator, optional external Supervisor, isolated Driver and independent read-only Reviewer without changing historical serialized evidence identities.

#### Scenario: Parallel changes
- **WHEN** a qualified Supervisor dispatches independent Drivers to separate worktrees
- **THEN** each Driver retains its own change authority and the Supervisor reconciles observations without becoming the implementation writer.

#### Scenario: Historical evidence
- **WHEN** existing records use legacy serialized role keys
- **THEN** replay continues to accept those keys without treating them as new role authority.

### Requirement: Operator wave decision

The Supervisor SHALL invoke `wave-plan --json` when asked to plan the next wave or resuming with an empty now lane, and present a numbered Decision Card. With a target, option 1 SHALL show the recommendation and observation track, option 2 the top single brief, and option 3 inspection or adjustment. A digit SHALL select an available choice. Without an eligible brief, offer inspection without a dispatch target. Planning and selection SHALL NOT launch Drivers or confer phase authority.

#### Scenario: Select a recommended wave

- **WHEN** the operator selects option 1
- **THEN** the Supervisor rechecks current evidence, confirmation and applicable phase grants before any dispatch

#### Scenario: No safe parallel wave

- **WHEN** the planner recommends the sequential fallback because no safe parallel wave can be recommended
- **THEN** the card presents the sequential recommendation and exact blocker without presenting unsafe concurrent work as launchable

#### Scenario: Excluded overlap alongside a safe wave

- **WHEN** briefs A and B are disjoint, brief C overlaps A, and the planner recommends A and B
- **THEN** option 1 retains A and B and displays C's overlap blocker

#### Scenario: No dispatch target

- **WHEN** the planner returns an empty recommendation because the next lane is empty or all next briefs are blocked
- **THEN** the card reports the reason and offers inspection without a selectable dispatch target

### Requirement: Bounded revocable Wave-Train grant
An adopting project SHALL require an explicit valid Wave-Train grant binding max_waves, max_wall_hours, a kill-switch pause file and auto_promote_loop_improvements before automatic continuation. It SHALL track consumed waves and expiry and revalidate the grant and all applicable phase authority before each launch.

#### Scenario: Continuation denied
- **WHEN** the grant is absent, invalid, expired or exhausted, the pause file exists, or goal, scope or invariant drift, CI failure or a security finding fires a governance stop
- **THEN** the Supervisor writes the wave recap and halts without launching a successor

### Requirement: Exclusive wave claim
Before dispatch the train SHALL atomically acquire an exclusive durable claim on a remaining wave and permit at most one successor per claim. An uncertain launch SHALL be reconciled before further dispatch.

#### Scenario: Competing final-wave attempts
- **WHEN** two continuation attempts race for the final remaining wave
- **THEN** only one obtains its durable claim and only that claimant may dispatch one successor

#### Scenario: Lost adapter acknowledgement
- **WHEN** an adapter acknowledgement is lost after a dispatch attempt
- **THEN** the claim remains unresolved and no further dispatch occurs until the actual launch is reconciled

### Requirement: Fresh Supervisor rotation
The train SHALL start each subsequent wave in a fresh Supervisor conversation with only a compact structured verified handover, after independent adapter qualification and live state reconciliation. It SHALL support documented Herdr, Orca and Antigravity conversation routes without assuming host equivalence.

#### Scenario: Adapter rotation
- **WHEN** an authorized successor is launched through Herdr, Orca or Antigravity
- **THEN** a fresh session receives the verified handover and the prior Supervisor conversation is not reused

#### Scenario: Adapter unavailable
- **WHEN** adapter qualification or handover verification is missing
- **THEN** no successor is launched and the stop is recorded

### Requirement: Feedback cannot change governance
The train SHALL treat operational hints as provisional non-authoritative guidance, retain governance observations for human review, and require full charter, independent review, CI and security gates for any promoted improvement.

#### Scenario: Governance observation without an active stop
- **WHEN** the miner identifies a possible hard-governance improvement but no governance stop has fired
- **THEN** it records an observation with a human-required gate in the later lane and may continue an otherwise authorized safe wave without applying that change

#### Scenario: Operational hint
- **WHEN** the miner identifies an operational speedup
- **THEN** it includes a provisional hint in the handover and a later brief candidate, without weakening any gate

### Requirement: Controlled improvement promotion
The train SHALL use auto_promote_loop_improvements to control promotion of eligible operational candidates from the later lane. Promotion never weakens hard governance and retains all required charter, independent review, CI and security gates.

#### Scenario: Automatic promotion disabled
- **WHEN** auto_promote_loop_improvements is false and an eligible operational candidate is mined
- **THEN** it remains in the later lane for manual promotion

#### Scenario: Automatic promotion enabled
- **WHEN** auto_promote_loop_improvements is true and an eligible operational candidate is mined
- **THEN** automatic promotion is permitted only within the stated governance gates, without weakening hard governance

### Requirement: Explicit short Wave-Train invocation
The Supervisor SHALL recognize an explicit `wave-train` subcommand with an optional project and bounded overrides. Plain Supervisor invocation SHALL retain manual single-decision behavior and SHALL NOT grant a Wave-Train.

#### Scenario: Explicit request with defaults
- **WHEN** an operator invokes `/release-train-supervisor wave-train [<project>]` or `$release-train-supervisor wave-train [<project>]` under an adopting project policy
- **THEN** the Supervisor uses at most three waves, six wall hours, operational auto-promotion enabled, and `wave-train.pause` under the verified private records root unless valid overrides are supplied
- **AND** it verifies a bounded revocable grant and all separate phase authority before dispatch

#### Scenario: Plain resume
- **WHEN** the operator invokes the Supervisor without `wave-train`
- **THEN** it resumes manual supervision or presents a manual Decision Card without inferring a train grant

#### Scenario: Explicit overrides
- **WHEN** the operator supplies valid `max-waves=<n>`, `max-wall-hours=<h>` or `auto-promote=true|false`
- **THEN** the Supervisor applies those bounds within applicable project policy and retains explicit long-form overrides

#### Scenario: Rejected overrides
- **WHEN** an invocation supplies an invalid value such as `auto-promote=flase`, conflicting flags, duplicate flags or an unknown override key
- **THEN** the Supervisor rejects each such invocation and stops before dispatch

### Requirement: Resolve train context before authority
The Supervisor SHALL resolve the project, vault and private records root unambiguously from verified context and verify the selected project's reciprocal repository association, whether selected explicitly or automatically, before constructing the grant or pause-file path. Ambiguity SHALL produce a manual Decision Card without launch or promotion.

#### Scenario: One eligible project
- **WHEN** a verified vault has exactly one non-wiki project and no explicit project was supplied
- **THEN** the Supervisor may select that project after verifying its reciprocal repository association

#### Scenario: Explicit project among multiple projects
- **WHEN** an operator names an eligible project in a verified vault containing multiple non-wiki projects
- **THEN** the Supervisor selects the named project only after verifying its reciprocal repository association

#### Scenario: Stale reciprocal association
- **WHEN** the selected project's vault entry points to a repository that does not confirm the reciprocal association
- **THEN** the Supervisor presents a manual Decision Card before constructing a grant or pause-file path and does not launch or promote

#### Scenario: Missing or ambiguous context
- **WHEN** the project, vault or pause-file root is missing, conflicting or ambiguous, including multiple eligible projects without a selection
- **THEN** the Supervisor stops at a manual Decision Card and does not infer a train or dispatch

### Requirement: Preserve bounded train safety at short entry
The short entrypoint SHALL use the existing bounded train lifecycle, structured startup handover, live safety checks, end-of-wave recap and qualified fresh-session rotation. It SHALL preserve compatibility with existing valid grants and pause-file conventions.

#### Scenario: Train startup and continuation
- **WHEN** the context and authority are verified
- **THEN** the Supervisor obtains `wave-plan --emit-handover`, checks the pause file and live evidence, and follows exclusive claim and separate phase-grant checks before dispatch
- **AND** at wave exit it runs `wave-recap` and rotates to a qualified fresh Supervisor session before a successor

#### Scenario: Stop or governance observation
- **WHEN** the pause file exists, limits expire or exhaust, goal/scope/invariant drift occurs, CI or security fails, or required evidence is unresolved
- **THEN** the train halts before further dispatch
- **AND** governance observations remain human-required while only eligible operational improvements can be promoted under the flag and all delivery gates

#### Scenario: Existing explicit grant
- **WHEN** a previously valid long-form grant uses its existing `pause-<id>` convention
- **THEN** it remains valid and is checked under its original bounds without silently changing its pause path

### Requirement: Preserve atomic wave custody across operating systems
Wave claims and settlement SHALL preserve exclusive hard-link publication and support Linux, macOS and native Windows. POSIX directory durability SHALL remain in effect on Linux and macOS.

#### Scenario: Competing native Windows wave claims
- **WHEN** two Supervisors try to claim one successor wave on a supported Windows filesystem
- **THEN** exactly one claim succeeds and only the owner can settle it
- **AND** neither operation depends on opening a Windows directory for POSIX fsync

#### Scenario: POSIX durability failure
- **WHEN** a required directory sync fails on Linux or macOS
- **THEN** report the failure and preserve the original claim identity for reconciliation

### Requirement: Tolerate transient Windows checkpoint replacement failures
Driver handover publication SHALL retry transient EPERM, EBUSY and EACCES within a fixed bound on Windows while keeping visible checkpoints atomic.

#### Scenario: Temporarily busy checkpoint
- **WHEN** another process briefly denies replacement of the checkpoint
- **THEN** readers see the previous checkpoint or the complete new checkpoint
- **AND** a persistent failure is reported without a successful publication claim

### Requirement: Accept exact Driver planning evidence on native Windows
Supervisor handoff to a frozen plan SHALL use the normal guarded OpenSpec proposal path on native Windows with the same exact planning inventory and validation checks used on Linux and macOS.

#### Scenario: Native planning paths use Windows separators
- **WHEN** native status and apply instructions identify the exact validated planning files in the registered Windows worktree
- **THEN** the freeze assessment recognizes those files through the retained repository-relative inventory and can admit the ordinary plan-only freeze
- **AND** out-of-scope paths and changed hashes or modes remain blocked

### Requirement: Document concurrent runtime checkout isolation
Supervisor guidance SHALL describe linked worktrees under one clone for disjoint changes under one Supervisor and separate local clones, records roots, cache roots and scratch vaults for simultaneous runtimes or A/B testing the same revision.

#### Scenario: Two runtimes compare one revision
- **WHEN** operators run simultaneous runtimes against the same revision
- **THEN** the playbook assigns each runtime its own clone, records root, cache root and scratch vault
- **AND** retains distinct local custody with coordination through verified Git and GitHub observations

### Requirement: Explicit native Windows Herdr binding

The Supervisor SHALL explicitly select Herdr Core or standalone Herdr and verify the corresponding executable, runtime and attachment before launching or interacting with a terminal. Actions on an existing terminal SHALL also require its exact Driver and worktree binding. Windows executable discovery SHALL honor native path and executable extension rules and the supported standalone override. Core and standalone environment indicators SHALL serve as discovery hints only.

#### Scenario: Authorized fresh launch
- **WHEN** the Supervisor has verified launch authority, the selected runtime, its attachment and scope, and the intended worktree cwd, and has reconciled any prior launch attempt
- **THEN** permit one terminal creation and read back the created terminal's exact identity and worktree binding before any prompt
- **AND** if the creation result is uncertain, use read-only reconciliation before considering a retry

#### Scenario: Explicit Core selection on Windows PowerShell
- **WHEN** Herdr Core is selected and its exact client, named-pipe attachment, scope and terminal identity agree with the verified Driver and worktree
- **THEN** use the qualified Core commands for that session
- **AND** leave phase acceptance to the verified Driver checkpoint

#### Scenario: Standalone discovery or attachment fails
- **WHEN** standalone Herdr is selected but has no verified standalone attachment, including when a Core-only session returns `server_not_running`
- **THEN** report the missing standalone attachment and the supported explicit recovery choices
- **AND** neither substitute Core automatically nor start or prompt a Driver

#### Scenario: Handover binding or terminal output is uncertain
- **WHEN** terminal identity, delivery, or handover evidence is ambiguous, mismatched or unavailable
- **THEN** preserve existing checkpoint state and reconcile by read-only observation
- **AND** stop before duplicate launch or prompt delivery

### Requirement: Qualify Windows PowerShell Herdr supervision

Windows PowerShell Herdr support SHALL be limited to capabilities demonstrated by exact-version native live qualification. The workflow SHALL preserve native PowerShell literal input, bound waits, keep profile diagnostics separate from structured output, and preserve the operator's live sessions.

#### Scenario: Bounded disposable Core pilot
- **WHEN** separately authorized on the pinned Windows, PowerShell and Herdr Core runtime
- **THEN** privately retain evidence for status and terminal discovery, disposable launch with the exact cwd, literal dollar sign and USD prompt receipt, bounded wait and readback, authoritative handover reconciliation, and cleanup of the owned terminal
- **AND** leave the operator's Core service and unrelated terminals untouched

#### Scenario: Capability remains unverified
- **WHEN** an exact standalone or Core capability cannot be exercised or its result cannot be proved
- **THEN** describe the observed limitation and provide only a verified fallback or read-only inspection
- **AND** preserve the qualified Linux and macOS Herdr and Orca routes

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

### Requirement: Transport qualified Driver prompts safely

The Supervisor SHALL preserve adapter, change, worktree and grant binding. It SHALL store oversized or multiline briefs privately and send one safely quoted pointer of at most 500 characters. Reuse SHALL require a verified settled terminal and linked worktree.

#### Scenario: Multiline brief with shell metacharacters
- **WHEN** a qualified Orca or Herdr request contains a multiline prompt with dollar signs or quote characters
- **THEN** the complete prompt is recoverable from a private file under the change's records root and exactly one bounded literal pointer is submitted, with unchanged retry identity

#### Scenario: Settled Orca terminal reuse
- **WHEN** the current registration, terminal and prior dispatch settlement agree with the authorized linked worktree
- **THEN** the reuse argument vector selects `--terminal` and an uncertain or mismatched registration stops reuse

#### Scenario: Orca launch in an existing linked worktree
- **WHEN** the Supervisor starts a fresh terminal or reuses a settled terminal in the bound existing linked worktree
- **THEN** the argument vector omits the worktree creation flags `--repo` and `--name`
- **AND** fresh launch selects `--agent` and settled-terminal reuse selects `--terminal`

#### Scenario: Reply and unsolicited send
- **WHEN** a Supervisor answers worker mail or initiates a separate message
- **THEN** a reply binds the original message and run, while a send binds the run, destination terminal, dispatch and subject; each uses its own qualified command and literal body

### Requirement: Guard Codex Driver startup

Every qualified argv-capable Codex Driver launch SHALL default to `check_for_update_on_startup=false` and preserve explicitly supplied supported overrides. Windows Codex launches SHALL reject private configuration or records attachments. Orca 1.4.251 has no native Codex argument passthrough. The Supervisor SHALL expose this boundary and use host Codex configuration or a separately qualified argv-capable launcher for startup settings.

#### Scenario: Private Windows directory attachment
- **WHEN** a Codex launch would attach an owner-private root or a path overlapping that root
- **THEN** admission fails before spawning the client or mutating custody

#### Scenario: Startup update default on all qualified hosts
- **WHEN** a Driver launches Codex through a qualified argv-capable adapter on Windows, macOS or Linux
- **THEN** the launch supplies `-c check_for_update_on_startup=false` by default
- **AND** an explicitly supplied supported override remains in effect

#### Scenario: Orca Codex launch without native argument passthrough
- **WHEN** a Driver launches Codex through qualified Orca 1.4.251
- **THEN** the launch remains available and omits native Codex startup arguments
- **AND** the Supervisor surfaces the capability boundary and identifies host Codex configuration or a qualified argv-capable launcher for startup settings

### Requirement: Preserve private Supervisor file custody

Dynamic Supervisor file I/O SHALL use verified descriptors, reject redirected and non-regular records and preserve private atomic publication and existing records across failure.

#### Scenario: File identity changes during a read or write
- **WHEN** a dynamic record path redirects or no longer identifies the verified opened file
- **THEN** the operation fails closed without consuming unverified data or replacing an existing record

### Requirement: Retire owned Driver assets in order

The Supervisor SHALL stop the owned worker, settle the identified terminal and remove only the proven owned, clean worktree through its selected runtime. Repeated calls SHALL reconcile already completed steps and retain uncertain or modified assets.

#### Scenario: Orca Windows teardown and retry
- **WHEN** eligible Orca assets are retired and a retry observes a previously completed step
- **THEN** worker settlement precedes terminal closure, terminal closure precedes Orca worktree removal, and readback verifies absence in both Orca and Git

#### Scenario: Herdr Core and Git-only teardown
- **WHEN** the explicitly selected host is Herdr Core or a verified non-Orca Git-only route
- **THEN** the helper retires the owned Core terminal through Core where applicable and verifies the owned worktree's removal through Git
- **AND** eligible residual scratch is moved to private quarantine, and dirty or unproved assets are retained

### Requirement: Bind closeout checks and author identity

The Supervisor SHALL support linked-worktree scanning and complete exact-head PR check settlement before relying on closeout evidence. Authorized squash argument construction SHALL include the configured Git author email only after verification for the authenticated GitHub account.

#### Scenario: Linked-worktree scanner rejects its checkout context
- **WHEN** `aikido_scan_paths` exits 2 with the established linked-worktree diagnostic
- **THEN** the helper invokes the qualified OpenGrep CLI against the same approved checkout and scan scope, retaining the actual backend and result
- **AND** other failures stay explicit and findings remain actionable

#### Scenario: Late security review and invalid author email
- **WHEN** the required exact-head `Aikido Security: Deep Review` check is missing or pending, the head changes, or the configured Git email lacks verification
- **THEN** the helper does not yield ready squash arguments
- **AND** an authorized exact-head closeout with passing checks and a verified configured email supplies `--author-email` as a separate argument pair

### Requirement: Surface companion scope drift before freeze

The Supervisor SHALL inspect the adopting project's `PROJECT.md` companion declarations and the repository's literal skill inventory assertions before admitting a skill-modifying plan freeze. The observed paths SHALL be checked against the declared plan scope and active parallel ownership.

#### Scenario: Version coupling discovered in an omitted file
- **WHEN** a test or documented source version requires a companion edit outside proposed scope
- **THEN** the helper reports the path, evidence and required disposition before freeze
- **AND** unresolved scope or parallel ownership conflicts block admission without changing the plan or adding authority

### Requirement: Bound phase brief and terminal prompt

The Supervisor SHALL dispatch with a private disk-backed brief and bounded trigger.

#### Scenario: Dispatch an authorized phase

- **WHEN** authority, custody and transport are verified
- **THEN** the four blocks give goal, exact scope and companions, constraints and integrated token caps, and exact check commands
- **AND** the trigger points to the brief and targets 300 characters within 500 and the qualified limit

### Requirement: Bound iterative verification output

Drivers SHALL run targeted checks during iteration.

#### Scenario: A check is noisy

- **WHEN** a check produces verbose output
- **THEN** retain full output and exit status and report selected excerpts and the log path
- **AND** readiness requires all exact-head gates and independent review

### Requirement: Publish qualified CLI efficiency guidance

The package SHALL link playbooks for Antigravity, Codex, Claude Code and Grok.

#### Scenario: Select a client control

- **WHEN** a Driver selects a control
- **THEN** distinguish advice from qualified controls, honor pins and grants, and keep the qualified fallback

#### Scenario: Verify the package

- **WHEN** package gates run
- **THEN** verify discovery, operator links, version pins, at most 50 files, and Hermes safe parity with zero added findings
