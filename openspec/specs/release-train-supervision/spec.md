---
metadata_version: 1
artifact: spec
capability: release-train-supervision
---
# release-train-supervision Specification

## Purpose
Recover authorized Driver dispatch and monitoring across Supervisor sessions using verified worktrees and portable wiki handoffs.

## Requirements

### Requirement: Reconcile a fresh session
The Supervisor SHALL read vault `hot.md`, `_meta/voice.md`, private `_meta/local.md`, selected project notes and brief; reconcile exact change, phase, worktree and Driver against live Git/GitHub before governance; verify reciprocal wiki/repo association before following a reverse pointer.

#### Scenario: Existing Driver after a handoff
- WHEN recorded active Driver matches pane, checkout and phase
- THEN resume monitoring that Driver; launch no duplicate

#### Scenario: Missing or stale context
- WHEN project/host context is missing or recorded identity conflicts with reciprocal association, live checkout or pane
- THEN gather read-only evidence; stop before writes or launch on unresolved conflict

### Requirement: Verify an authorized Driver launch
The Supervisor SHALL verify phase grant/worktree, use only configured auth, check delivery in selected pane and reconcile uncertainty before retry.

#### Scenario: Worktree dispatch
- WHEN a phase grant and dedicated worktree are verified
- THEN launch or relay into bound Driver, initialize SSH agent access only if approved setup requires it, and observe expected cwd, session and request
- AND keep host config/auth out of tracked wiki files

#### Scenario: Adapter cannot prove delivery
- WHEN the host cannot confirm correct launch, request delivery or capable monitoring
- THEN assume no start and send no duplicate
- AND retain verified observations for recovery

### Requirement: Maintain reactive monitoring
The Supervisor SHALL arm a one-shot check in launch/unblock turn, inspect bound Driver and relevant repo evidence on wake, rearm while active and retain ownership until verified completion or governance stop.

#### Scenario: Routine progress
- WHEN the scheduled check finds work or a routine recoverable failure within granted phase
- THEN diagnose internally, report observed progress and rearm before yielding

#### Scenario: Monitoring fails after launch
- WHEN the active Driver cannot be attached to the intended timer
- THEN switch to a verified in-session monitoring route if available
- AND preserve active session and escalate if no verified monitor remains

### Requirement: Record a real stop
The Supervisor SHALL relay exact decisions and escalate material scope, authority, budget, safety and unresolved evidence conflicts via numbered Decision Card. One authorized wiki writer SHALL record and read back the checkpoint in selected brief.

#### Scenario: Approval or protected finish is pending
- WHEN the Driver reaches a phase requiring operator authority
- THEN show exact identity/evidence with numbered choices and recommendation first
- AND preserve unconsumed grant; record stage, observed HEAD and next action

#### Scenario: Terminal completion
- WHEN the authoritative delivery evidence and applicable cleanup readback agree
- THEN stop the timer; record completion and next safe action in brief, which feeds static dashboards

#### Scenario: Interrupted checkpoint write
- WHEN the brief checkpoint disagrees with authoritative phase or evidence after an interrupted write
- THEN reconcile the selected brief before dispatch; preserve unrelated briefs/dashboards

### Requirement: Supervisor guidance for verifier findings and PR fixes
The Supervisor reference SHALL cover local verifier trust triage and targeted PR-fix delta review within existing authority.

#### Scenario: Triage a local verifier finding
- WHEN a finding concerns a local CLI verifier
- THEN the Local-CLI Trust-Boundary Filter separates real verifier logic, integrity and custody defects from objections assuming a remote trust service outside the model
- AND preserve evidence, fix genuine defects with regression coverage and use existing disposition authority; trust-model objections cannot clear real findings

#### Scenario: Allow bounded packet spillover
- WHEN a targeted PR-fix delta review may spill into a second packet
- THEN explain how to request up to two packets in original scoped grant under cap, review and finish rules
- AND preserve exact scope, spend reservation, proof and separate retry authority

### Requirement: Explicit Orca adapter binding
The Supervisor SHALL require explicit adapter selection and verify Orca executable/runtime before Driver actions. Env and labels SHALL be discovery hints only. Follow native path rules, including Windows case-insensitive `Path` and `PATHEXT`.

#### Scenario: Both terminal integrations are present
- WHEN Orca and Herdr hints are both present without an explicit selected binding
- THEN block sends; select neither adapter silently

#### Scenario: Linux screen reader collision
- WHEN executable resolution identifies the system screen reader as the candidate Orca CLI
- THEN refuse the candidate and offer safe read-only evidence inspection

#### Scenario: Native Windows executable resolution
- WHEN native Windows Orca is selected via valid `Path` executable or literal absolute override with spaces
- THEN resolve by Windows rules; reject overrides with shell args, metacharacters, controls or missing executables

### Requirement: Bound Driver requests and recovery
Orca actions SHALL bind exact worktree, runtime, native session, phase and request to held authority. Reconcile ambiguous/stale observations before sending or launching again. Journal and authority SHALL bind original literal request SHA-256.

#### Scenario: Submission outcome is ambiguous
- WHEN a submission fails or its acceptance is uncertain
- THEN treat the original as possibly active; inspect native evidence and reconcile the same request without blind duplication
- AND retry sends only via supported `--retry-request`, verified original ID and literal bytes

#### Scenario: Runtime or terminal handle becomes stale
- WHEN the recorded handle is stale or runtime identity changes
- THEN rediscover the handle and verify unchanged Driver ownership before sending; stop on conflict or uncertainty

#### Scenario: Transport acknowledges input
- WHEN an Orca 1.4.251 terminal-send envelope reports acceptance and consistent original request identity
- THEN classify via nested send and mutation evidence; retain provider, warnings and `input_accepted` versus `turn_started`
- AND claim phase acceptance only with matching native request and phase evidence

#### Scenario: Terminal launch or recovery
- WHEN the Supervisor is admitted to launch a terminal-bound Driver or reconcile an ambiguous terminal launch
- THEN the adapter selects `--surface terminal` explicitly
- AND verify Driver absence before a fresh launch; after reconciliation retry via `--retry-launch` with verified original operation ID and unchanged agent/request

### Requirement: Qualified Orca monitoring and human input
The Supervisor SHALL independently qualify monitoring and native human input before use. Idle panes or hook acknowledgment alone SHALL NOT prove either.

#### Scenario: Monitoring is unavailable
- WHEN a one-shot cannot return to the same Supervisor with binding, readback and retire/rearm evidence
- THEN block dispatch; allow read-only inspection

#### Scenario: Approval surface is unproved
- WHEN same-session native approval and denial cannot be demonstrated
- THEN block interaction without substituting pane state or hook result

#### Scenario: Terminal wait capability differs
- WHEN the Supervisor selects a bounded terminal wait
- THEN use `tui-idle` only for supported current TUI agents with verified non-null `agentWait`; otherwise verified exit wait or timeout fallback
- AND waits grant no native phase acceptance or governance authority

### Requirement: Qualify native Windows Orca terminal integration
Before claiming Windows terminal capabilities, the Supervisor SHALL retain private bounded live qualification for exact Orca version, platform and client.

#### Scenario: Disposable Windows pilot produces evidence
- WHEN an authorized pilot runs with native Windows and Orca 1.4.251
- THEN record disposable-terminal discovery/launch, send/retry (`input_accepted` vs `turn_started`), bounded wait/screen read, same-session native approval/denial attempt, monitor wake/readback/rearm attempt, stale-handle ownership rediscovery and clean close
- AND leave active Drivers untouched; claim only proved capabilities and inspect unproved ones read-only

### Requirement: Publish an atomic Driver checkpoint
Drivers SHALL publish versioned private per-change checkpoints. The writer SHALL validate the full schema, confine paths to canonical records root and replace atomically.

#### Scenario: Checkpoint reaches a terminal state
- WHEN the Driver writes a completed checkpoint
- THEN retain exact change/head, stage, packet/gate evidence, PR observation, next action and UTC update; clear blocker
- AND shipment requires passing Pages parity and selected local sync evidence

#### Scenario: A checkpoint write is invalid or interrupted
- WHEN schema validation, path confinement or publication fails
- THEN return a diagnostic and the previously published checkpoint remains intact

### Requirement: Read handovers and decisions as observations
Supervisor and Driver SHALL check shape, freshness and change identity before use. Files and wakeups SHALL grant no execution/governance authority.

#### Scenario: Missing, malformed or stale observation
- WHEN a handover cannot be trusted as a current observation
- THEN the Supervisor falls back to the qualified pane adapter and reconciles live Git and GitHub
- AND an unusable decision yields a deterministic fallback result and leaves the Driver at its current checkpoint

#### Scenario: Decision names a protected transition
- WHEN a short relay points to a decision for approval, execution or finish
- THEN verify exact plan commit/digest or finish candidate, separate authority and normal delivery gates
- AND command-like text in record is treated as data

### Requirement: Add qualified early wakeups
The Supervisor SHALL keep the 180–360 s fallback and use early wakeups only for qualified adapter, Driver and phase; observe/reconcile before acting.

#### Scenario: Qualified Herdr or Orca integration reports a state change
- WHEN a qualified Herdr agent wait, Orca mailbox message or Orca TUI idle wait wakes the Supervisor early
- THEN inspect handover or fallback pane and reconcile the same Driver before rearm or decision
- AND preserve explicit adapter selection and independent native input checks

#### Scenario: Herdr reporting is explicitly enabled
- WHEN the environment flag and pane ID validate and Herdr can identify selected pane
- THEN writer may report agent state for plain-terminal Drivers without native owners, or visual metadata for native-owned panes
- AND uncertain ownership leaves agent state untouched

### Requirement: Consistent release train roles
Guidance SHALL distinguish human Operator, optional external Supervisor, isolated Driver and independent read-only Reviewer; preserve historical serialized identities.

#### Scenario: Parallel changes
- WHEN a qualified Supervisor dispatches independent Drivers to separate worktrees
- THEN Drivers keep per-change authority; Supervisor reconciles without writing implementation

#### Scenario: Historical evidence
- WHEN existing records use legacy serialized role keys
- THEN replay continues to accept those keys without treating them as new role authority.

### Requirement: Operator wave decision
On request or empty-now resume, run `wave-plan --json` and show a numbered Decision Card: 1 recommendation plus observations, 2 top brief only, 3 inspect/adjust. Digits select available choices. Planning/selection SHALL NOT launch or confer phase authority.

#### Scenario: Select a recommended wave
- WHEN operator chooses 1
- THEN recheck live evidence, confirmation and phase grants before dispatch.

#### Scenario: No safe parallel wave
- WHEN sequential work is recommended
- THEN show the fallback and exact blocker, omitting unsafe launches.

#### Scenario: Excluded overlap alongside a safe wave
- WHEN A and B qualify and C overlaps A
- THEN option 1 lists A, B and C's blocker.

#### Scenario: No dispatch target
- WHEN the next lane is empty or blocked
- THEN give the reason and offer inspection only.

### Requirement: Bounded revocable Wave-Train grant
Automatic continuation SHALL require an explicit valid Wave-Train grant binding max_waves, max_wall_hours, kill-switch pause file and auto_promote_loop_improvements. Track consumption/expiry and recheck grant and phase authority before each launch.

#### Scenario: Continuation denied
- WHEN grant is absent, invalid, expired or exhausted; pause file exists; or drift in goal/scope/invariants, CI failure or security finding triggers a stop
- THEN write the wave recap and halts without launching a successor

### Requirement: Exclusive wave claim
The train SHALL atomically claim a remaining wave durably and exclusively before dispatch. Allow at most one successor per claim; reconcile uncertain launches first.

#### Scenario: Competing final-wave attempts
- WHEN two continuation attempts race for final remaining wave
- THEN only one obtains its durable claim and only that claimant may dispatch one successor

#### Scenario: Lost adapter acknowledgement
- WHEN an adapter acknowledgement is lost after a dispatch attempt
- THEN the claim remains unresolved and no further dispatch occurs until actual launch is reconciled

### Requirement: Fresh Supervisor rotation
The train SHALL rotate each successor into a fresh Supervisor conversation with only a compact structured verified handover after independent adapter qualification and live reconciliation. Support documented Herdr, Orca and Antigravity routes with separate proof.

#### Scenario: Adapter rotation
- WHEN an authorized successor is launched through Herdr, Orca or Antigravity
- THEN send verified handover to fresh session; never reuse prior conversation

#### Scenario: Adapter unavailable
- WHEN adapter qualification or handover verification is missing
- THEN record stop without successor launch

### Requirement: Feedback cannot change governance
Operational hints SHALL stay provisional and advisory. Governance requires human review; promotions retain full charter, independent review, CI and security gates. Use zero-confirmation within grants. Run all seven retrospective questions after every wave and Friction Miner for adopted trains.

#### Scenario: Governance observation without an active stop
- WHEN the miner identifies a possible hard-governance improvement but no governance stop has fired
- THEN record a human-required Later observation; otherwise authorized safe waves may proceed without applying it

#### Scenario: Operational hint
- WHEN the miner identifies an operational speedup
- THEN include provisional handover hint and Later candidate; retain every gate

### Requirement: Controlled improvement promotion
The train SHALL gate eligible Later operational promotion on auto_promote_loop_improvements and retain governance, charter, independent review, CI and security gates.

#### Scenario: Automatic promotion disabled
- WHEN auto_promote_loop_improvements is false and an eligible operational candidate is mined
- THEN keep it in Later for manual promotion

#### Scenario: Automatic promotion enabled
- WHEN auto_promote_loop_improvements is true and an eligible operational candidate is mined
- THEN permit autopromotion only with every stated governance gate intact

### Requirement: Explicit short Wave-Train invocation
The Supervisor SHALL recognize explicit `wave-train` with optional project and bounded overrides. Plain invocation SHALL stay manual single-decision with no train grant.

#### Scenario: Explicit request with defaults
- WHEN an operator invokes `/release-train-supervisor wave-train [<project>]` or `$release-train-supervisor wave-train [<project>]` under adopting policy
- THEN default to ≤3 waves, six wall hours, operational auto-promotion and `wave-train.pause` under verified private records root; honor valid overrides
- AND it verifies a bounded revocable grant and all separate phase authority before dispatch

#### Scenario: Plain resume
- WHEN the operator invokes the Supervisor without `wave-train`
- THEN it resumes manual supervision or presents a manual Decision Card without inferring a train grant

#### Scenario: Explicit overrides
- WHEN the operator supplies valid `max-waves=<n>`, `max-wall-hours=<h>` or `auto-promote=true|false`
- THEN apply bounds within project policy; retain explicit long-form overrides

#### Scenario: Rejected overrides
- WHEN an invocation has invalid values (e.g. `auto-promote=flase`), conflicting/duplicate flags or unknown keys
- THEN reject each such invocation and stops before dispatch

### Requirement: Resolve train context before authority
Before forming grant or pause path, the Supervisor SHALL unambiguously resolve project, vault and private records root from verified context and verify reciprocal repo association for explicit or automatic selection. Ambiguity SHALL produce a manual Decision Card without launch/promotion.

#### Scenario: One eligible project
- WHEN a verified vault has exactly one non-wiki project and no explicit project was supplied
- THEN the Supervisor may select that project after verifying its reciprocal repo association

#### Scenario: Explicit project among multiple projects
- WHEN an operator names an eligible project in a verified vault containing multiple non-wiki projects
- THEN the Supervisor selects the named project only after verifying its reciprocal repo association

#### Scenario: Stale reciprocal association
- WHEN selected project's vault entry points to a repo that does not confirm the reciprocal association
- THEN show a manual Decision Card before forming grant/pause path; no launch or promotion

#### Scenario: Missing or ambiguous context
- WHEN project, vault or pause root is missing, conflicting or ambiguous, including multiple eligible unselected projects
- THEN show a manual Decision Card; infer no train or dispatch

### Requirement: Preserve bounded train safety at short entry
Short entry SHALL reuse bounded lifecycle, structured startup handover, live safety checks, recap and qualified fresh sessions, preserving valid grants and pause-file conventions.

#### Scenario: Train startup and continuation
- WHEN the context and authority are verified
- THEN obtain `wave-plan --emit-handover`, check pause file and live evidence, verify exclusive claim and separate phase grant before dispatch
- AND at wave exit it runs `wave-recap` and rotates to a qualified fresh Supervisor session before a successor

#### Scenario: Stop or governance observation
- WHEN pause file exists, bounds expire/exhaust, goal/scope/invariants drift, CI/security fails or evidence is unresolved
- THEN the train halts before further dispatch
- AND keep governance human-required; promote only eligible operations under flag and all delivery gates

#### Scenario: Existing explicit grant
- WHEN a previously valid long-form grant uses its existing `pause-<id>` convention
- THEN it remains valid and is checked under its original bounds without silently changing its pause path

### Requirement: Preserve atomic wave custody across operating systems
Claims and settlement SHALL retain exclusive hard-link publication on Linux, macOS and native Windows, with POSIX directory durability on Linux/macOS.

#### Scenario: Competing native Windows wave claims
- WHEN two Supervisors try to claim one successor wave on a supported Windows filesystem
- THEN exactly one claim succeeds and only the owner can settle it
- AND neither operation depends on opening a Windows directory for POSIX fsync

#### Scenario: POSIX durability failure
- WHEN a required directory sync fails on Linux or macOS
- THEN report the failure and preserve original claim identity for reconciliation

### Requirement: Tolerate transient Windows checkpoint replacement failures
Windows checkpoint publication SHALL retry transient EPERM, EBUSY and EACCES within fixed bounds and stay atomic.

#### Scenario: Temporarily busy checkpoint
- WHEN another process briefly denies replacement of checkpoint
- THEN readers see the previous checkpoint or the complete new checkpoint
- AND a persistent failure is reported without a successful publication claim

### Requirement: Accept exact Driver planning evidence on native Windows
Native Windows freeze SHALL follow guarded OpenSpec proposal with the same exact inventory and checks as Linux/macOS.

#### Scenario: Native planning paths use Windows separators
- WHEN native status/apply instructions identify exact validated planning files in registered Windows worktree
- THEN recognize them by retained repo-relative inventory and allow normal plan-only freeze
- AND out-of-scope paths and changed hashes or modes remain blocked

### Requirement: Document concurrent runtime checkout isolation
Guidance SHALL cover one clone's linked worktrees for disjoint changes under one Supervisor; separate clones, records/cache roots and scratch vaults for simultaneous runtimes or same-revision A/B tests.

#### Scenario: Two runtimes compare one revision
- WHEN operators run simultaneous runtimes against the same revision
- THEN the playbook assigns each runtime its own clone, records root, cache root and scratch vault
- AND retains distinct local custody with coordination through verified Git and GitHub observations

### Requirement: Explicit native Windows Herdr binding
Select Herdr Core or standalone explicitly and verify executable, runtime and attachment before terminal actions. Existing terminals also require exact Driver/worktree binding. Windows discovery SHALL honor native path/extensions and supported standalone override. Core/standalone env hints grant discovery only.

#### Scenario: Authorized fresh launch
- WHEN launch grant, runtime, attachment/scope and worktree cwd are verified and prior launch reconciled
- THEN allow one terminal creation; read back exact terminal/worktree binding before any prompt
- AND if the creation result is uncertain, use read-only reconciliation before considering a retry

#### Scenario: Explicit Core selection on Windows PowerShell
- WHEN selected Core's exact client, named pipe, scope and terminal match verified Driver/worktree
- THEN use the qualified Core commands for that session
- AND leave phase acceptance to verified Driver checkpoint

#### Scenario: Standalone discovery or attachment fails
- WHEN selected standalone lacks verified attachment, including a Core-only session reporting `server_not_running`
- THEN report the missing standalone attachment and the supported explicit recovery choices
- AND neither substitute Core automatically nor start or prompt a Driver

#### Scenario: Handover binding or terminal output is uncertain
- WHEN terminal identity, delivery, or handover evidence is ambiguous, mismatched or unavailable
- THEN preserve existing checkpoint state and reconcile by read-only observation
- AND stop before duplicate launch or prompt delivery

### Requirement: Qualify Windows PowerShell Herdr supervision
Windows PowerShell Herdr SHALL be limited to exact-version live native proof. Preserve literal input and live sessions, bound waits and isolate profile diagnostics from structured output.

#### Scenario: Bounded disposable Core pilot
- WHEN separately authorized on pinned Windows, PowerShell and Herdr Core runtime
- THEN retain private evidence of status/discovery, disposable launch with exact cwd, literal dollar/USD receipt, bounded wait/readback, authoritative handover reconciliation and owned terminal cleanup
- AND leave the operator's Core service and unrelated terminals untouched

#### Scenario: Capability remains unverified
- WHEN an exact standalone or Core capability cannot be exercised or its result cannot be proved
- THEN describe the observed limitation and provide only a verified fallback or read-only inspection
- AND preserve the qualified Linux and macOS Herdr and Orca routes

### Requirement: Verify Windows Herdr runtime before agent launch
The harness SHALL require explicit supported profile/runtime and verify executable, version, attachment and interaction before launch. Fail closed without Orca, bare shell or other adapter fallback.

#### Scenario: Profile selection is absent or invalid
- WHEN a caller supplies no profile or an unsupported profile
- THEN preflight reports the profile error, creates no terminal and sends no input

#### Scenario: An authorized regular run has ambiguous or missing attachment
- WHEN regular run lacks verified Core, runtime reports server_not_running, or standalone/Core hints conflict with attachment
- THEN report the failing preflight, creates no terminal and sends no input

### Requirement: Bind regular Windows Herdr agent runs to approved worktrees
The Supervisor SHALL expose explicit regular/test profiles over shared native Windows Core lifecycle. Regular runs bind each authorized Driver/implementer to approved linked worktree and exact owned terminal. Tests use the isolated contract.

#### Scenario: An authorized regular agent run is requested
- WHEN regular profile has approved registered linked worktree and role/launch/input grants
- THEN verify canonical cwd/worktree, launch one unique background terminal and retain Core ID, address, creation timestamp, PID and directory device/file ID
- AND preserve approved records/cache/agent state/worktree; use Core Codex no-daemon and reverify before prompt, bounded observation or cleanup
- AND longer instructions use a verified attempt-bound private file handoff outside the native command argument list

#### Scenario: A retained regular terminal or worktree is replaced
- WHEN the registered worktree, runtime or terminal identity differs before a prompt or teardown
- THEN the harness fails closed and leaves the replacement and unrelated terminals untouched

### Requirement: Isolate native Windows Herdr test-agent runs
Ship an opt-in PowerShell 7+ test-agent harness with explicit Herdr runtime and verified attachment. Before launch each run SHALL own runtime session, background terminal, scratch checkout, records/cache roots and agent profiles.

#### Scenario: An attached Core test run is requested
- WHEN an authorized test selects a supported native Windows Herdr Core and client combination
- THEN preflight verifies exact executable, version, named-pipe runtime and test session identity
- AND the run uses a private session and config, isolated checkout and agent state, and a unique background terminal
- AND a Core Codex launch uses no-daemon mode

#### Scenario: The transport or isolation is unverified
- WHEN attachment is missing, standalone reports `server_not_running`, transport is ambiguous or agent could use a personal profile
- THEN report the failed prerequisite before launching or prompting
- AND it preserves existing sessions and performs no implicit adapter substitution

### Requirement: Observe bounded Windows Herdr runs in both profiles
Both profiles SHALL send bounded literal prompts into verified owned terminals, observe exact native completion and retain private transcript/lifecycle evidence within deadlines.

#### Scenario: The test uses integrated or plain-terminal observation
- WHEN the owned terminal starts a supported integrated, plain-terminal or detached agent
- THEN selected transport preserves PowerShell dollars, USD text and apostrophes in supported prompts up to 650 characters
- AND native waits and the outer wait have explicit deadlines
- AND the run correlates the transcript and completion evidence to exact terminal and attempt
- AND default known-agent idle fallback alone cannot establish success

#### Scenario: An approved regular agent receives input and goes idle
- WHEN a regular Driver/implementer receives a literal prompt with dollars or apostrophes, or an attempt-bound file pointer for longer input
- THEN preserve approved input and observes the owned terminal under both a native timeout and an outer deadline
- AND require attempt-bound handover/exit evidence correlated to terminal readback; idle alone is incomplete
- AND it retains applicable private transcript and lifecycle evidence before owned-terminal teardown

#### Scenario: PowerShell emits diagnostic banners
- WHEN diagnostics accompany a structured transport response
- THEN response parsing uses the structured output channel
- AND retain diagnostic evidence separately

### Requirement: Reconcile and tear down owned Windows Herdr execution assets
Both profiles SHALL verify settlement and remove only owned terminal resources on every outcome, including timeout/partial launch. Preserve live Core without hc server stop/restart. Regular teardown keeps approved worktree/agent state; test teardown releases scratch or reports quarantine cause.

#### Scenario: A regular run fails or times out
- WHEN a regular agent fails or exceeds its deadline after the owned terminal is identified
- THEN retain available private transcript, handover and lifecycle evidence; reconcile settlement, kill/remove only that Core terminal, verify absence and keep worktree/approved state

#### Scenario: An owned Core test attempt times out
- WHEN a Core test attempt exceeds its deadline
- THEN retain available evidence and reconciles the terminal and child processes
- AND idempotently kill/remove only owned terminal; verify absence before scratch release
- AND it reports failure and quarantines unresolved scratch if settlement cannot be proved

#### Scenario: Either profile has an uncertain terminal creation
- WHEN the harness cannot establish whether a launch took effect
- THEN reconcile original attempt against runtime inventory before retry; create no duplicate or untracked terminal
- AND it leaves unrelated terminals and live Core state untouched

### Requirement: Qualify Windows test-agent capabilities from live evidence
The project SHALL distinguish offline fixtures from bounded Windows live proof; publish only evidence-backed exact Herdr/agent qualifications.

#### Scenario: An authorized native Windows qualification run completes
- WHEN the Core matrix is assessed for delivery
- THEN private evidence proves launch, prompt, observation, capture and teardown in both profiles for at least one integrated and one plain-terminal or detached agent at exact versions
- AND mark unproved combinations unqualified; standalone interaction needs independent proof
- AND the default cross-platform offline test inventory does not launch live agents

### Requirement: Transport qualified Driver prompts safely
Bind verified adapter, change, worktree and grant. The Supervisor SHALL store oversized/multiline briefs privately and send one safely quoted ≤500-character pointer. Verify settled terminal and linked worktree before reuse.

#### Scenario: Multiline brief with shell metacharacters
- WHEN a qualified Orca or Herdr request contains a multiline prompt with dollar signs or quote characters
- THEN recover full prompt from private per-change records; submit exactly one bounded literal pointer with unchanged retry identity

#### Scenario: Settled Orca terminal reuse
- WHEN current registration, terminal and prior dispatch settlement agree with the authorized linked worktree
- THEN the reuse argument vector selects `--terminal` and an uncertain or mismatched registration stops reuse

#### Scenario: Orca launch in an existing linked worktree
- WHEN the Supervisor starts a fresh terminal or reuses a settled terminal in bound existing linked worktree
- THEN the argument vector omits the worktree creation flags `--repo` and `--name`
- AND fresh launch selects `--agent` and settled-terminal reuse selects `--terminal`

#### Scenario: Reply and unsolicited send
- WHEN a Supervisor answers worker mail or initiates a separate message
- THEN bind replies to original message/run and sends to run, destination, dispatch and subject; each uses its qualified command and literal body

### Requirement: Guard Codex Driver startup
Qualified argv-capable Codex launches default to `check_for_update_on_startup=false`, preserving supported explicit overrides. Windows launches SHALL reject private config/records attachments. Orca 1.4.251 lacks Codex argv passthrough; expose that limit and use host config or separately qualified argv launcher.

#### Scenario: Private Windows directory attachment
- WHEN a Codex launch would attach an owner-private root or a path overlapping that root
- THEN admission fails before spawning the client or mutating custody

#### Scenario: Startup update default on all qualified hosts
- WHEN a Driver launches Codex through a qualified argv-capable adapter on Windows, macOS or Linux
- THEN default launch includes `-c check_for_update_on_startup=false`
- AND retain explicit supported override

#### Scenario: Orca Codex launch without native argument passthrough
- WHEN a Driver launches Codex through qualified Orca 1.4.251
- THEN the launch remains available and omits native Codex startup arguments
- AND surface limit and identify host Codex config or qualified argv launcher

### Requirement: Preserve private Supervisor file custody
Supervisor I/O SHALL use verified descriptors, reject redirected/non-regular records and preserve private atomic publication and existing records across failure.

#### Scenario: File identity changes during a read or write
- WHEN a dynamic record path redirects or no longer identifies verified opened file
- THEN fail closed without reading unverified data or replacing retained records

### Requirement: Retire owned Driver assets in order
The Supervisor SHALL stop the owned worker, settle its terminal and remove only verified owned clean worktree via selected runtime. Repeats reconcile completed steps and preserve uncertain/modified assets.

#### Scenario: Orca Windows teardown and retry
- WHEN eligible Orca assets are retired and a retry observes a previously completed step
- THEN settle worker, close terminal, remove Orca worktree in order; verify absence in Orca and Git

#### Scenario: Herdr Core and Git-only teardown
- WHEN the explicitly selected host is Herdr Core or a verified non-Orca Git-only route
- THEN retire owned terminal through Core where applicable; verify owned worktree removal through Git
- AND quarantine eligible scratch privately; retain dirty/unproved assets

### Requirement: Bind closeout checks and author identity
Support linked-worktree scanning and settle all exact-head PR checks before closeout. Authorized squash SHALL include configured author email only after verification for authenticated GitHub account.

#### Scenario: Linked-worktree scanner rejects its checkout context
- WHEN `aikido_scan_paths` exits 2 with the established linked-worktree diagnostic
- THEN use qualified OpenGrep against the same approved checkout/scope; retain actual backend and result
- AND other failures stay explicit and findings remain actionable

#### Scenario: Late security review and invalid author email
- WHEN required exact-head `Aikido Security: Deep Review` is missing/pending, HEAD changes, or Git email is unverified
- THEN refuse ready squash arguments
- AND for authorized exact-head closeout with passing checks and verified configured email, supply `--author-email` as a separate argument pair

### Requirement: Surface companion scope drift before freeze
Before skill freeze, the Supervisor SHALL check `PROJECT.md` companions and literal repo skill inventories against scope and active parallel ownership.

#### Scenario: Version coupling discovered in an omitted file
- WHEN a test or source version pin requires an out-of-scope companion
- THEN report its path, evidence and disposition before freeze
- AND block on unresolved scope or ownership conflicts and preserve plan and authority

### Requirement: Bound phase brief and terminal prompt
The Supervisor SHALL dispatch with a private disk-backed brief and bounded trigger.

#### Scenario: Dispatch
- WHEN authority, custody and transport pass
- THEN list goal, exact scope and companions, constraints and token caps, and exact checks in four blocks
- AND point to the brief in 300 characters where possible, capped at 500 and the qualified limit

### Requirement: Bound iterative verification output
Guidance SHALL direct targeted iteration checks and complete final-candidate gates, retaining full evidence with bounded output.

#### Scenario: Noisy check
- WHEN output is verbose
- THEN retain output and status, report excerpts and log path
- AND require all exact-head gates and independent review

### Requirement: Publish qualified CLI efficiency guidance
The Supervisor SHALL publish discoverable Antigravity, Codex, Claude Code and Grok efficiency guidance, distinguish advisory thresholds from supported controls and keep pins/admission in existing config and grants.

#### Scenario: Select controls
- WHEN a control is version-sensitive
- THEN verify support, honor pins and grants, and retain qualified fallback

#### Scenario: Gate the package
- WHEN verifying the package
- THEN check discovery, links, version pins, ≤50 files, and Hermes safe parity with zero additions

### Requirement: Order wave publication
For N ≥ 2, the Supervisor SHALL publish in order and reconcile one protected archive after all merges.

#### Scenario: Wave closeout
- WHEN wave candidates are ready
- THEN rebase onto verified target, renew exact-head gates and review, publish with `Refs #<issue>` and verify merge before advancing.
- AND require batch authority, fresh independent read-only Direct-CLI worktree review of exact closure SHA and per-member acceptance
