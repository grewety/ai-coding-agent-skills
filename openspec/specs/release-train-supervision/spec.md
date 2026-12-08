---
metadata_version: 1
artifact: spec
capability: release-train-supervision
---
# release-train-supervision Specification

## Purpose
Recover authorized Driver dispatch and monitoring across Supervisor sessions with verified worktrees and portable wiki handoffs.

## Requirements

### Requirement: Reconcile a fresh session
Supervisor SHALL read vault `hot.md`, `_meta/voice.md`, private `_meta/local.md`, selected project notes and brief. Before governance, reconcile exact change/phase/worktree/Driver with live Git/GitHub. Verify reciprocal wiki/repo association before using a reverse pointer.
#### Scenario: Existing Driver
- WHEN recorded active Driver matches pane, checkout and phase
- THEN resume; launch no duplicate
#### Scenario: Stale context
- WHEN project/host context is missing or recorded identity conflicts with reciprocal association, live checkout or pane
- THEN gather read-only evidence; stop before writes or launch on unresolved conflict

### Requirement: Verify an authorized Driver launch
Supervisor SHALL verify phase grant/worktree, use only configured auth, confirm delivery in selected pane and reconcile uncertainty before retry.
#### Scenario: Worktree dispatch
- WHEN a phase grant and dedicated worktree are verified
- THEN launch or relay into bound Driver, initialize SSH agent access only if approved setup requires it, and observe expected cwd, session and request
- AND keep host config/auth out of tracked wiki files
#### Scenario: Unproved delivery
- WHEN the host cannot confirm correct launch, request delivery or capable monitoring
- THEN assume no start and send no duplicate
- AND retain verified observations for recovery

### Requirement: Maintain reactive monitoring
Supervisor SHALL arm a one-shot check in the launch/unblock turn. On wake check bound Driver and relevant repo evidence. Rearm while active and retain ownership until verified completion or governance stop.
#### Scenario: Routine progress
- WHEN the scheduled check finds work or a routine recoverable failure within granted phase
- THEN diagnose internally, report observed progress and rearm before yielding
#### Scenario: Monitoring failure
- WHEN the active Driver cannot be attached to the intended timer
- THEN switch to a verified in-session monitoring route if available
- AND preserve active session and escalate if no verified monitor remains

### Requirement: Record a real stop
Supervisor SHALL relay exact decisions and use numbered Decision Cards for material scope, authority, budget, safety and unresolved evidence conflicts. One authorized wiki writer SHALL record and read back the checkpoint in selected brief.
#### Scenario: Authority pending
- WHEN Driver reaches a phase requiring operator authority
- THEN show exact identity/evidence with numbered choices and recommendation first
- AND preserve unconsumed grant; record stage, observed HEAD and next action
#### Scenario: Completion
- WHEN authoritative delivery evidence agrees with applicable cleanup readback
- THEN stop timer and record completion/next safe action in the brief feeding dashboards
#### Scenario: Interrupted checkpoint
- WHEN the brief checkpoint disagrees with authoritative phase or evidence after an interrupted write
- THEN reconcile selected brief before dispatch and preserve unrelated briefs/dashboards

### Requirement: Supervisor guidance for verifier findings and PR fixes
The Supervisor reference SHALL cover local verifier trust triage and targeted PR-fix delta review within existing authority.
#### Scenario: Verifier finding
- WHEN a finding concerns a local CLI verifier
- THEN use the Local-CLI Trust-Boundary Filter to separate verifier logic/integrity/custody defects from out-of-model remote trust objections
- AND retain evidence, fix genuine defects with regression tests and use existing disposition authority. Trust-model objections cannot clear genuine findings
#### Scenario: Packet spillover
- WHEN a targeted PR-fix delta review may spill into a second packet
- THEN document requesting ≤2 packets within original scoped grant under cap, review and finish rules
- AND preserve exact scope, spend reservation, proof and separate retry authority

### Requirement: Explicit Orca adapter binding
Supervisor SHALL require explicit adapter selection and verify Orca executable/runtime before Driver actions. Env and labels SHALL only aid discovery. Follow native path rules, including Windows case-insensitive `Path` and `PATHEXT`.
#### Scenario: Conflicting hints
- WHEN Orca and Herdr hints are both present without an explicit selected binding
- THEN block sends and implicit adapter selection
#### Scenario: Screen reader collision
- WHEN executable resolution identifies the system screen reader as the candidate Orca CLI
- THEN the adapter refuses the candidate and offers only safe read-only evidence inspection
#### Scenario: Windows resolution
- WHEN native Windows Orca is selected via valid `Path` executable or literal absolute override with spaces
- THEN resolve by Windows rules; reject overrides with shell args, metacharacters, controls or missing executables

### Requirement: Bound Driver requests and recovery
Orca actions SHALL bind exact worktree/runtime/native session/phase/request to held authority. Reconcile ambiguous/stale observations before resend/relaunch. Journal and authority SHALL bind original literal request SHA-256.
#### Scenario: Uncertain submission
- WHEN a submission fails or its acceptance is uncertain
- THEN treat original as possibly active; inspect native evidence and reconcile same request without blind duplication
- AND retry sends only via supported `--retry-request`, verified original ID and literal bytes
#### Scenario: Stale runtime/handle
- WHEN the recorded handle is stale or runtime identity changes
- THEN rediscover the handle and verify unchanged Driver ownership before sending; stop on conflict or uncertainty
#### Scenario: Input acknowledged
- WHEN Orca 1.4.251 terminal-send reports acceptance with matching original request identity
- THEN classify via nested send and mutation evidence; retain provider, warnings and `input_accepted` versus `turn_started`
- AND claim phase acceptance only with matching native request and phase evidence
#### Scenario: Launch/recovery
- WHEN Supervisor is admitted to launch a terminal-bound Driver or reconcile an ambiguous terminal launch
- THEN explicitly select `--surface terminal`
- AND verify Driver absence before a fresh launch; after reconciliation retry via `--retry-launch` with verified original operation ID and unchanged agent/request

### Requirement: Qualified Orca monitoring and human input
Supervisor SHALL independently qualify monitoring and native human input before use. Idle panes or hook acknowledgment alone SHALL NOT prove either.
#### Scenario: No monitoring
- WHEN a one-shot cannot return to same Supervisor with binding, readback and retire/rearm evidence
- THEN block dispatch; allow read-only inspection
#### Scenario: Unproved approval
- WHEN same-session native approval and denial cannot be demonstrated
- THEN block interaction without substituting pane state or hook result
#### Scenario: Wait capability
- WHEN Supervisor selects a bounded terminal wait
- THEN use `tui-idle` only for supported current TUI agents with verified non-null `agentWait`; otherwise verified exit wait or timeout fallback
- AND waits grant no native phase acceptance or governance authority

### Requirement: Qualify native Windows Orca terminal integration
Before claiming Windows terminal capabilities, Supervisor SHALL retain private bounded live qualification for exact Orca version, platform and client.
#### Scenario: Windows pilot
- WHEN an authorized pilot runs with native Windows and Orca 1.4.251
- THEN record disposable terminal discovery/launch, send/retry (`input_accepted` vs `turn_started`), bounded wait/screen read, attempts at same-session native approval/denial and monitor wake/readback/rearm, stale-handle ownership rediscovery and clean close
- AND leave active Drivers untouched; claim only proved capabilities and inspect unproved ones read-only

### Requirement: Publish an atomic Driver checkpoint
Drivers SHALL publish versioned private change checkpoints. Writers SHALL validate full schema, confine paths to canonical records root and replace atomically.
#### Scenario: Terminal checkpoint
- WHEN Driver writes a completed checkpoint
- THEN retain exact change/head, stage, packet/gate evidence, PR observation, next action and UTC update; clear blocker
- AND shipment requires passing Pages parity and selected local sync evidence
#### Scenario: Invalid checkpoint write
- WHEN schema validation, path confinement or publication fails
- THEN return a diagnostic and the previously published checkpoint remains intact

### Requirement: Read handovers and decisions as observations
Supervisor and Driver SHALL check shape, freshness and change identity before use. Files and wakeups SHALL grant no execution/governance authority.
#### Scenario: Unusable observation
- WHEN a handover cannot be trusted as a current observation
- THEN Supervisor falls back to the qualified pane adapter and reconciles live Git and GitHub
- AND an unusable decision yields a deterministic fallback result and leaves Driver at its current checkpoint
#### Scenario: Protected decision
- WHEN a short relay points to a decision for approval, execution or finish
- THEN verify exact plan commit/digest or finish candidate, separate authority and normal delivery gates
- AND treat command-like record text as data

### Requirement: Add qualified early wakeups
Supervisor SHALL keep the 180–360 s fallback and use early wakeups only for qualified adapter, Driver and phase; observe/reconcile before acting.
#### Scenario: Qualified early wake
- WHEN a qualified Herdr agent wait, Orca mailbox message or Orca TUI idle wait wakes Supervisor early
- THEN inspect handover/fallback pane and reconcile same Driver before rearm or decision
- AND preserve explicit adapter selection and independent native input checks
#### Scenario: Explicit Herdr reporting
- WHEN the environment flag and pane ID validate and Herdr can identify selected pane
- THEN writer may report agent state for plain-terminal Drivers without native owners, or visual metadata for native-owned panes
- AND uncertain ownership leaves agent state untouched

### Requirement: Consistent release train roles
Guidance SHALL distinguish human Operator, optional external Supervisor, isolated Driver and independent read-only Reviewer. Keep historical serialized identities.
#### Scenario: Parallel changes
- WHEN a qualified Supervisor dispatches independent Drivers to separate worktrees
- THEN Drivers keep per-change authority; Supervisor reconciles without writing implementation
#### Scenario: Historical evidence
- WHEN existing records use legacy serialized role keys
- THEN replay accepts those keys without granting new role authority.

### Requirement: Operator wave decision
At request or empty-now resume, Supervisor SHALL run `wave-plan --json` and show a numbered Decision Card. With targets, offer 1 recommendation/observations, 2 top brief, 3 inspect/adjust. A digit SHALL select an available choice. Planning/selection SHALL NOT launch Drivers or confer phase authority.
#### Scenario: Choose recommended wave
- WHEN operator chooses 1
- THEN recheck live evidence, confirmation and phase grants before dispatch.
#### Scenario: No safe wave
- WHEN sequential work is recommended
- THEN show the fallback and exact blocker, omitting unsafe launches.
#### Scenario: Excluded overlap
- WHEN A and B qualify and C overlaps A
- THEN option 1 lists A, B and C's blocker.
#### Scenario: No target
- WHEN the next lane is empty or blocked
- THEN give the reason and offer inspection only.

### Requirement: Bounded revocable Wave-Train grant
Automatic continuation SHALL require an explicit valid Wave-Train grant binding max_waves, max_wall_hours, kill-switch pause file and auto_promote_loop_improvements. Track consumption/expiry; recheck grant and phase authority before each launch.
#### Scenario: Continuation denied
- WHEN grant is absent, invalid, expired or exhausted; pause file exists; or drift in goal/scope/invariants, CI failure or security finding triggers a stop
- THEN write the wave recap and halts without launching a successor

### Requirement: Exclusive wave claim
The train SHALL atomically claim a remaining wave durably and exclusively before dispatch. Allow at most one successor per claim; reconcile uncertain launches first.
#### Scenario: Final-wave race
- WHEN two continuation attempts race for final remaining wave
- THEN only one obtains its durable claim and only that claimant may dispatch one successor
#### Scenario: Lost acknowledgement
- WHEN an adapter acknowledgement is lost after a dispatch attempt
- THEN the claim remains unresolved and block dispatch until actual launch is reconciled

### Requirement: Fresh Supervisor rotation
With independent adapter qualification and live reconciliation, each successor SHALL use a fresh Supervisor session with only a compact structured verified handover. Support documented Herdr, Orca and Antigravity routes with separate proof.
#### Scenario: Adapter rotation
- WHEN launching an authorized successor via Herdr, Orca or Antigravity
- THEN send verified handover to a fresh session without reusing the prior one
#### Scenario: Adapter unavailable
- WHEN adapter qualification or handover verification is missing
- THEN record stop without successor launch

### Requirement: Feedback cannot change governance
Supervisor SHALL retain governance observations for human review, keep hints provisional/advisory and require full charter, independent review, CI and security for promotions. Use the recommended safe reversible default within grant only with no goal, scope, hard invariant or spend-cap drift. Log action, authority and rationale on one line. Governance gates SHALL require Decision Cards. Adopted trains run Friction Miner.
#### Scenario: Governance without stop
- WHEN the miner identifies a possible hard-governance improvement but no governance stop has fired
- THEN record a human-required Later observation; otherwise authorized safe waves may proceed without applying it
#### Scenario: Operational hint
- WHEN the miner identifies an operational speedup
- THEN include a provisional handover hint and Later candidate while retaining every gate
#### Scenario: Wave retrospective
- WHEN any wave ends, including a manual wave
- THEN Supervisor SHALL review seven topics: speed/critical path, preventable roundtrips/rework, token/context/session-rotation efficiency, surprises/footguns, headroom/cap pressure, needless human interruptions and plan overhaul/reprioritization

### Requirement: Controlled improvement promotion
The train SHALL gate eligible Later operational promotion on auto_promote_loop_improvements and keep governance, charter, independent review, CI and security gates.
#### Scenario: Promotion disabled
- WHEN auto_promote_loop_improvements is false and an eligible operational candidate is mined
- THEN keep it in Later for manual promotion
#### Scenario: Promotion enabled
- WHEN auto_promote_loop_improvements is true and an eligible operational candidate is mined
- THEN autopromote only with all governance gates

### Requirement: Explicit short Wave-Train invocation
Supervisor SHALL accept explicit `wave-train` with optional project and bounded overrides. Plain invocation SHALL stay manual single-decision and SHALL NOT grant a train.
#### Scenario: Explicit defaults
- WHEN an operator invokes `/release-train-supervisor wave-train [<project>]` or `$release-train-supervisor wave-train [<project>]` under adopting policy
- THEN default to ≤3 waves, six wall hours, operational auto-promotion and `wave-train.pause` under verified private records root; honor valid overrides
- AND verify a bounded revocable grant and separate phase authority before dispatch
#### Scenario: Plain resume
- WHEN the operator invokes Supervisor without `wave-train`
- THEN resume manual supervision or show a manual Decision Card without inferring a train grant
#### Scenario: Explicit overrides
- WHEN given valid `max-waves=<n>`, `max-wall-hours=<h>` or `auto-promote=true|false`
- THEN apply bounds within project policy; retain explicit long-form overrides
#### Scenario: Rejected overrides
- WHEN invocation has invalid values (e.g. `auto-promote=flase`), conflicting/duplicate flags or unknown keys
- THEN reject before dispatch

### Requirement: Resolve train context before authority
Before forming grant/pause path, Supervisor SHALL resolve project, vault and private records root unambiguously from verified context and confirm reciprocal repo association for explicit or automatic selection. Ambiguity SHALL produce a manual Decision Card without launch/promotion.
#### Scenario: One eligible project
- WHEN a verified vault has exactly one non-wiki project and no explicit project was supplied
- THEN Supervisor may select it only after verifying the reciprocal repo association
#### Scenario: Explicit project
- WHEN an operator names an eligible project in a verified vault containing multiple non-wiki projects
- THEN select it only after verifying the reciprocal repo association
#### Scenario: Stale association
- WHEN selected project's vault entry points to a repo that cannot confirm reciprocity
- THEN show a manual Decision Card before forming grant/pause path. No launch or promotion
#### Scenario: Ambiguous context
- WHEN project, vault or pause root is missing, conflicting or ambiguous, including multiple eligible unselected projects
- THEN show a manual Decision Card; infer no train or dispatch

### Requirement: Preserve bounded train safety at short entry
Short entry SHALL retain bounded lifecycle, structured startup handover, live safety checks, recap, qualified fresh sessions, valid grants and pause-file conventions.
#### Scenario: Start/continue train
- WHEN context and authority are verified
- THEN obtain `wave-plan --emit-handover`, check pause file and live evidence, verify exclusive claim and separate phase grant before dispatch
- AND run `wave-recap` at wave exit and rotate to a qualified fresh Supervisor before a successor
#### Scenario: Stop or governance
- WHEN pause file exists, bounds expire/exhaust, goal/scope/invariants drift, CI/security fails or evidence is unresolved
- THEN the train halts before further dispatch
- AND keep governance human-required; promote only eligible operations under flag and all delivery gates
#### Scenario: Existing grant
- WHEN a valid existing long-form grant uses `pause-<id>`
- THEN honor it under its original bounds and preserve its pause path

### Requirement: Preserve atomic wave custody across operating systems
Claims and settlement SHALL retain exclusive hard-link publication on Linux, macOS and native Windows, with POSIX directory durability on Linux/macOS.
#### Scenario: Windows claim race
- WHEN two Supervisors claim one successor on a supported Windows filesystem
- THEN exactly one claim succeeds and only the owner can settle it
- AND claim and settlement need no POSIX directory fsync on Windows
#### Scenario: POSIX sync failure
- WHEN a required directory sync fails on Linux or macOS
- THEN report failure and preserve original claim identity for reconciliation

### Requirement: Tolerate transient Windows checkpoint replacement failures
Windows checkpoint publication SHALL retry transient EPERM, EBUSY and EACCES within fixed bounds and stay atomic.
#### Scenario: Busy checkpoint
- WHEN another process briefly denies checkpoint replacement
- THEN readers see the old or complete new checkpoint
- AND report persistent failure and claim no publication

### Requirement: Accept exact Driver planning evidence on native Windows
Native Windows freeze SHALL follow guarded OpenSpec proposal with same exact inventory and checks as Linux/macOS.
#### Scenario: Windows planning paths
- WHEN native status/apply identifies exact validated plan files in registered Windows worktree
- THEN use retained repo-relative inventory and allow normal plan-only freeze
- AND out-of-scope paths and changed hashes or modes remain blocked

### Requirement: Document concurrent runtime checkout isolation
Guidance SHALL cover linked worktrees in one clone for disjoint changes under one Supervisor and separate clones, records/cache roots and scratch vaults for concurrent runtimes or same-revision A/B tests.
#### Scenario: Concurrent runtimes
- WHEN operators run simultaneous runtimes against same revision
- THEN the playbook assigns each its own clone, records/cache roots and scratch vault
- AND keep local custody distinct and coordinate through verified Git/GitHub observations

### Requirement: Explicit native Windows Herdr binding
Supervisor SHALL explicitly select Herdr Core or standalone and verify executable, runtime and attachment before terminal launch/interaction. Existing terminals SHALL require exact Driver/worktree binding. Windows discovery SHALL honor native paths/extensions and supported standalone override. Env only aids discovery.
#### Scenario: Authorized launch
- WHEN launch grant, runtime, attachment/scope and worktree cwd are verified and prior launch reconciled
- THEN permit one terminal creation and verify exact terminal/worktree binding before prompting
- AND reconcile uncertain creation read-only before retry
#### Scenario: Explicit Core on PowerShell
- WHEN selected Core client, named pipe, scope and terminal exactly match verified Driver/worktree
- THEN use qualified Core commands for that session
- AND leave phase acceptance to verified Driver checkpoint
#### Scenario: Standalone failure
- WHEN selected standalone lacks verified attachment, including `server_not_running` in a Core-only session
- THEN report missing standalone attachment and supported explicit recovery
- AND forbid automatic Core selection, Driver launch or prompt
#### Scenario: Uncertain handover/output
- WHEN terminal identity, delivery or handover evidence is ambiguous, mismatched or unavailable
- THEN preserve checkpoint and reconcile read-only
- AND stop before duplicate launch or prompt delivery

### Requirement: Qualify Windows PowerShell Herdr supervision
Windows PowerShell Herdr SHALL require exact-version native live proof. Preserve literal input and live sessions, bound waits and isolate profile diagnostics from structured output.
#### Scenario: Disposable Core pilot
- WHEN separately authorized on pinned Windows, PowerShell and Herdr Core runtime
- THEN privately retain status/discovery, disposable launch/exact cwd, literal dollar/USD receipt, bounded wait/readback, authoritative handover reconciliation and owned terminal cleanup
- AND preserve live Core and unrelated terminals
#### Scenario: Unverified capability
- WHEN exact standalone or Core capability is untestable or unproved
- THEN report observed limits and offer only verified fallback or read-only inspection
- AND preserve the qualified Linux and macOS Herdr and Orca routes

### Requirement: Verify Windows Herdr runtime before agent launch
Before launch the harness SHALL verify explicit supported profile/runtime, executable, version, attachment and interaction. It SHALL fail closed without Orca, bare shell or other fallback.
#### Scenario: Invalid profile
- WHEN profile is missing or unsupported
- THEN preflight reports profile error without terminal creation or input
#### Scenario: Unproved regular attachment
- WHEN regular run lacks verified Core, runtime reports server_not_running, or standalone/Core hints conflict with attachment
- THEN report failed preflight without terminal creation or input

### Requirement: Bind regular Windows Herdr agent runs to approved worktrees
Supervisor SHALL expose explicit regular/test profiles on shared native Windows Core. Bind regular Drivers/implementers to approved linked worktrees and exact owned terminals; apply test isolation to test runs.
#### Scenario: Authorized regular run
- WHEN the regular profile has an approved registered linked worktree and role/launch/input grants
- THEN verify canonical cwd/worktree, create one unique background terminal and retain Core ID, address, creation timestamp, PID and directory device/file ID
- AND preserve approved records/cache/agent state/worktree, use Core Codex no-daemon and reverify before prompt, bounded observation or cleanup
- AND send longer instructions by verified attempt-bound private file, outside native argv
#### Scenario: Replaced regular resources
- WHEN registered worktree, runtime or terminal differs before input or teardown
- THEN fail closed and preserve replacement and unrelated terminals

### Requirement: Isolate native Windows Herdr test-agent runs
Ship an opt-in PowerShell 7+ harness with explicit Herdr runtime and verified attachment. Before launch each run SHALL own its session, background terminal, scratch checkout, records/cache roots and agent profiles.
#### Scenario: Attached Core test
- WHEN an authorized test selects a supported native Windows Herdr Core and client combination
- THEN preflight verifies exact executable/version, named-pipe runtime and test-session identity
- AND use private session/config, isolated checkout/agent state and one unique background terminal
- AND a Core Codex launch uses no-daemon mode
#### Scenario: Unproved transport/isolation
- WHEN attachment is missing, standalone reports `server_not_running`, transport is ambiguous or the agent could access a personal profile
- THEN report the failed prerequisite before launching or prompting
- AND preserve existing sessions and forbid implicit adapter substitution

### Requirement: Observe bounded Windows Herdr runs in both profiles
Both profiles SHALL send bounded literal prompts to verified owned terminals, observe exact native completion and retain private transcript/lifecycle evidence by deadline.
#### Scenario: Test observation
- WHEN the owned terminal starts a supported integrated, plain-terminal or detached agent
- THEN preserve PowerShell dollars, USD text and apostrophes in supported prompts ≤650 characters
- AND bound native and outer waits by explicit deadlines
- AND bind transcript and completion evidence to exact terminal and attempt
- AND known-agent idle fallback alone proves no success
#### Scenario: Regular input then idle
- WHEN a regular Driver/implementer receives a prompt with dollars or apostrophes, or an attempt-bound file pointer for longer input
- THEN preserve approved input and observe the owned terminal by native and outer deadlines
- AND require attempt-bound handover/exit evidence tied to terminal readback; idle alone is insufficient
- AND retain applicable private transcript/lifecycle evidence before teardown
#### Scenario: PowerShell diagnostics
- WHEN diagnostics accompany a structured transport response
- THEN parse the structured output channel
- AND retain diagnostic evidence separately

### Requirement: Reconcile and tear down owned Windows Herdr execution assets
Both profiles SHALL verify settlement and remove only owned terminal resources, including after timeout or partial launch. Both SHALL keep live Core without hc server stop/restart. Regular teardown SHALL retain approved worktree/agent state. Test teardown SHALL release scratch or explain quarantine.
#### Scenario: Regular failure/timeout
- WHEN a regular agent fails or times out after owned terminal identification
- THEN retain private evidence available (transcript/handover/lifecycle), reconcile settlement, kill/remove only that terminal, verify absence and preserve worktree/approved state
#### Scenario: Core test timeout
- WHEN a Core test attempt exceeds its deadline
- THEN retain available evidence and reconcile terminal and children
- AND idempotently kill/remove only owned terminal; verify absence before scratch release
- AND report failure and quarantine unresolved scratch if settlement is unproved
#### Scenario: Uncertain terminal creation
- WHEN the harness cannot establish whether a launch took effect
- THEN reconcile original attempt against runtime inventory before retry; create no duplicate or untracked terminal
- AND preserve unrelated terminals and live Core state

### Requirement: Qualify Windows test-agent capabilities from live evidence
The project SHALL distinguish offline fixtures from bounded Windows live proof; publish only evidence-backed exact Herdr/agent qualifications.
#### Scenario: Native Windows qualification
- WHEN the Core matrix is assessed for delivery
- THEN private evidence proves launch, prompt, observation, capture and teardown in both profiles for ≥1 integrated and ≥1 plain-terminal/detached agent at exact versions
- AND mark unproved combinations unqualified; qualify standalone interaction independently
- AND default cross-platform offline tests launch no live agents

### Requirement: Transport qualified Driver prompts safely
Supervisor SHALL bind adapter/change/worktree/grant, keep oversized/multiline briefs private and send one safely quoted ≤500-character pointer. Reuse SHALL require a verified settled terminal and linked worktree.
#### Scenario: Brief metacharacters
- WHEN a qualified Orca/Herdr multiline prompt contains dollars or quotes
- THEN recover the full private change prompt and send one bounded literal pointer with unchanged retry identity
#### Scenario: Settled terminal reuse
- WHEN current registration, terminal and prior dispatch settlement agree with the authorized linked worktree
- THEN use `--terminal` only if registration is certain and matches
#### Scenario: Orca linked-worktree launch
- WHEN Supervisor starts a fresh terminal or reuses a settled terminal in bound existing linked worktree
- THEN omit worktree creation args `--repo` and `--name`
- AND use `--agent` for fresh launch and `--terminal` for settled-terminal reuse
#### Scenario: Reply or send
- WHEN Supervisor replies to worker mail or sends a separate message
- THEN bind replies to original message/run and sends to run/destination/dispatch/subject; use qualified commands and literal bodies

### Requirement: Guard Codex Driver startup
Qualified argv-capable Codex launches SHALL default to `check_for_update_on_startup=false` with supported explicit overrides. Windows launches SHALL reject private config/records attachments. Orca 1.4.251 lacks Codex argv passthrough. Supervisor SHALL report this and use host config or separately qualified argv launcher.
#### Scenario: Private attachment
- WHEN Codex would attach an owner-private root or overlapping path
- THEN reject before client spawn or custody mutation
#### Scenario: Startup default
- WHEN a Driver launches Codex through a qualified argv-capable adapter on Windows, macOS or Linux
- THEN default launch includes `-c check_for_update_on_startup=false`
- AND retain explicit supported override
#### Scenario: Orca without argv passthrough
- WHEN a Driver launches Codex through qualified Orca 1.4.251
- THEN launch without native Codex startup args
- AND surface limit and identify host Codex config or qualified argv launcher

### Requirement: Preserve private Supervisor file custody
Supervisor I/O SHALL use verified descriptors, reject redirected/non-regular records and preserve private atomic publication and existing records across failure.
#### Scenario: File identity drift
- WHEN a record path redirects or no longer names the verified opened file
- THEN reject without unverified reads or record replacement

### Requirement: Retire owned Driver assets in order
Supervisor SHALL stop its worker, settle its terminal and remove only verified owned clean worktree through selected runtime. Reconcile completed steps on retry; preserve uncertain/modified assets.
#### Scenario: Orca Windows teardown
- WHEN eligible Orca assets are retired and a retry observes a previously completed step
- THEN settle worker, close terminal, remove Orca worktree in order; verify absence in Orca and Git
#### Scenario: Herdr Core/Git teardown
- WHEN the explicitly selected host is Herdr Core or a verified non-Orca Git-only route
- THEN retire owned terminal via Core when applicable; verify Git worktree removal
- AND quarantine eligible scratch privately; retain dirty/unproved assets

### Requirement: Bind closeout checks and author identity
Support linked-worktree scanning and settle all exact-head PR checks before closeout. Authorized squash SHALL use configured author email only after verification against the authenticated GitHub account.
#### Scenario: Linked-worktree scanner failure
- WHEN `aikido_scan_paths` exits 2 with the established linked-worktree diagnostic
- THEN use qualified OpenGrep against same approved checkout/scope; retain actual backend and result
- AND other failures stay explicit and findings remain actionable
#### Scenario: Late review or invalid email
- WHEN exact-head `Aikido Security: Deep Review` is absent/pending, HEAD drifts or Git email is unverified
- THEN withhold ready squash arguments
- AND for authorized exact-head closeout with passing checks and verified configured email, pass `--author-email` in a separate argument pair

### Requirement: Surface companion scope drift before freeze
Before freeze Supervisor SHALL compare `PROJECT.md` companions and literal repo skill inventories with scope and parallel ownership.
#### Scenario: Omitted companion
- WHEN a test or source version pin requires an out-of-scope companion
- THEN report path, evidence and disposition before freeze
- AND block on unresolved scope or ownership conflicts and preserve plan and authority

### Requirement: Bound phase brief and terminal prompt
Supervisor SHALL dispatch with a private disk-backed brief and bounded trigger.
#### Scenario: Dispatch
- WHEN authority, custody and transport pass
- THEN list goal, exact scope and companions, constraints and token caps, and exact checks in four blocks
- AND point to the brief in 300 characters where possible, capped at 500 and the qualified limit

### Requirement: Bound iterative verification output
Guidance SHALL require targeted iteration checks and complete final-candidate gates, retaining full evidence with bounded output.
#### Scenario: Noisy check
- WHEN output is verbose
- THEN retain output and status, report excerpts and log path
- AND require all exact-head gates and independent review

### Requirement: Publish qualified CLI efficiency guidance
Supervisor SHALL publish discoverable Antigravity, Codex, Claude Code and Grok efficiency guidance, distinguish advisory thresholds from supported controls and keep pins/admission in existing config and grants.
#### Scenario: Select controls
- WHEN a control is version-sensitive
- THEN verify support, honor pins and grants, and retain qualified fallback
#### Scenario: Package gates
- WHEN verifying the package
- THEN check discovery, links, version pins, ≤50 files, and Hermes safe parity with zero additions

### Requirement: Order wave publication
For N ≥ 2, Supervisor SHALL publish in order and reconcile one protected archive after all merges.
#### Scenario: Wave closeout
- WHEN wave candidates are ready
- THEN rebase onto verified target, renew exact-head gates/review, publish with `Refs #<issue>` and verify merge before advancing.
- AND require batch authority, fresh independent read-only Direct-CLI worktree review of exact closure SHA and per-member acceptance
